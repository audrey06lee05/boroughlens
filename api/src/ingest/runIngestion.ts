/**
 * runIngestion.ts
 * The generic ingestion pipeline for any DataSource:
 * lock -> discover -> skip if already imported -> create pending release ->
 * download + parse (outside any transaction) -> in ONE transaction: write rows,
 * supersede the old active release, activate the new one.
 * Any failure marks the release 'failed' and leaves the previous data serving.
 * The lock's connection gets a heartbeat while the import runs (see
 * holdConnection.ts), so a long download can't let the database go to sleep.
 */

import type { Pool } from "pg";
import type { DataSource } from "./types";
import { holdConnection } from "./holdConnection";

export type IngestionResult =
  | { status: "locked" }
  | { status: "no-release-found" }
  | { status: "already-imported"; version: string }
  | { status: "activated"; version: string; releaseId: number; dataTo: string }
  | { status: "failed"; version: string; releaseId: number; error: string };

async function startRelease(pool: Pool, sourceId: string, version: string): Promise<number | null> {
  const { rows } = await pool.query<{ id: string; status: string }>(
    "SELECT id, status FROM source_releases WHERE source = $1 AND source_version = $2",
    [sourceId, version],
  );
  const existing = rows[0];

  if (existing && (existing.status === "active" || existing.status === "superseded")) return null;

  // failed, or pending left behind by a crashed run: we hold this source's lock,
  // so no other run can be using it. Reset it and try again.
  if (existing) {
    await pool.query(
      `UPDATE source_releases
       SET status = 'pending', error = NULL, started_at = now(), finished_at = NULL
       WHERE id = $1`,
      [existing.id],
    );
    return Number(existing.id);
  }

  const inserted = await pool.query<{ id: string }>(
    "INSERT INTO source_releases (source, source_version) VALUES ($1, $2) RETURNING id",
    [sourceId, version],
  );
  return Number(inserted.rows[0].id);
}

export async function runIngestion<T extends { dataTo: string }, Raw>(
  pool: Pool,
  source: DataSource<T, Raw>,
): Promise<IngestionResult> {
  const lockKey = `ingest:${source.id}`;
  const lockClient = await pool.connect();
  let broken = false;
  try {
    const { rows } = await lockClient.query<{ locked: boolean }>(
      "SELECT pg_try_advisory_lock(hashtext($1)) AS locked",
      [lockKey],
    );
    if (!rows[0].locked) return { status: "locked" };

    const held = holdConnection(lockClient);
    try {
      const release = await source.discover();
      if (!release) return { status: "no-release-found" };

      const releaseId = await startRelease(pool, source.id, release.version);
      if (releaseId === null) return { status: "already-imported", version: release.version };

      try {
        const raw = await source.download(release);
        const areas = await pool.query<{ gss_code: string }>("SELECT gss_code FROM areas");
        const parsed = await source.parse(raw, { boroughCodes: new Set(areas.rows.map((a) => a.gss_code)) });

        // If the lock's connection dropped, another run may now hold the lock:
        // fail rather than activate.
        held.check();

        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          await source.write(client, releaseId, parsed);
          await client.query(
            "UPDATE source_releases SET status = 'superseded' WHERE source = $1 AND status = 'active'",
            [source.id],
          );
          await client.query(
            "UPDATE source_releases SET status = 'active', data_to = $2, finished_at = now() WHERE id = $1",
            [releaseId, parsed.dataTo],
          );
          await client.query("COMMIT");
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        } finally {
          client.release();
        }

        return { status: "activated", version: release.version, releaseId, dataTo: parsed.dataTo };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await pool.query(
          "UPDATE source_releases SET status = 'failed', error = $2, finished_at = now() WHERE id = $1",
          [releaseId, message.slice(0, 2000)],
        );
        return { status: "failed", version: release.version, releaseId, error: message };
      }
    } finally {
      held.stop();
      if (held.isLost()) {
        broken = true; // the lock ended with the connection's session
      } else {
        await lockClient.query("SELECT pg_advisory_unlock(hashtext($1))", [lockKey]);
      }
    }
  } finally {
    lockClient.release(broken); // true = discard a broken connection instead of reusing it
  }
}
