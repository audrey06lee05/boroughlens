/**
 * seedAreas.ts
 * Loads the 32 London boroughs from the ONS Census 2021 TS001 file into the
 * areas table. Upserts in one transaction, so it's safe to run repeatedly.
 * Run with: npm run seed --workspace api
 */

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "./pool";
import { parseLondonBoroughs } from "./parseCensus";

const SEED_FILE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../db/seed-data/census2021-ts001-ltla.csv",
);

async function main() {
  const rows = parseLondonBoroughs(await readFile(SEED_FILE, "utf8"));
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const r of rows) {
      await client.query(
        `INSERT INTO areas (gss_code, name, population)
         VALUES ($1, $2, $3)
         ON CONFLICT (gss_code)
         DO UPDATE SET name = EXCLUDED.name, population = EXCLUDED.population`,
        [r.gssCode, r.name, r.population],
      );
    }
    await client.query("COMMIT");
    console.log(`Seeded ${rows.length} boroughs.`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
