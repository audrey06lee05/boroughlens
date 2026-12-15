/**
 * holdConnection.ts
 * Keeps the connection that holds an import's advisory lock alive while the
 * import downloads data, which can take several minutes. Neon suspends the
 * database after 5 minutes without queries and closes idle connections, which
 * would also drop the lock. A "SELECT 1" heartbeat keeps it awake, and an error
 * listener records a dropped connection so the import fails cleanly instead of
 * crashing the process.
 */

import type { PoolClient } from "pg";

export const HEARTBEAT_MS = 60_000;

export type HeldConnection = {
  /** Throws if the connection was lost, because the lock went with it. */
  check(): void;
  /** True once the connection has failed; release it with destroy = true. */
  isLost(): boolean;
  stop(): void;
};

export function holdConnection(client: PoolClient, intervalMs = HEARTBEAT_MS): HeldConnection {
  let lost: Error | null = null;
  const onError = (err: Error) => {
    lost ??= err;
  };
  client.on("error", onError);

  const timer = setInterval(() => {
    client.query("SELECT 1").catch((err: Error) => {
      lost ??= err;
    });
  }, intervalMs);
  timer.unref(); // never keep the process alive just for the heartbeat

  return {
    check() {
      if (lost) throw new Error(`Lost the database connection holding the import lock: ${lost.message}`);
    },
    isLost: () => lost !== null,
    stop() {
      clearInterval(timer);
      client.off("error", onError);
    },
  };
}
