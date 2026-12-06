/**
 * cli.ts
 * Command-line entry point to run one ingestion by hand.
 * Usage: npm run ingest --workspace api -- price
 */

import { pool } from "../db/pool";
import { runIngestion } from "./runIngestion";
import { createHpiSource } from "./hpi/hpiSource";

const SOURCES = {
  price: createHpiSource,
};

async function main() {
  const id = process.argv[2];
  if (!id || !(id in SOURCES)) {
    console.error(
      `Usage: npm run ingest --workspace api -- <source>\nSources: ${Object.keys(SOURCES).join(", ")}`,
    );
    process.exitCode = 2;
    return;
  }
  const source = SOURCES[id as keyof typeof SOURCES]();
  const result = await runIngestion(pool, source);
  console.log(JSON.stringify(result, null, 2));
  if (result.status === "failed") process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
