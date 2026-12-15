/**
 * cli.ts
 * Command-line entry point to run one ingestion by hand.
 * Usage: npm run ingest --workspace api -- price | rates | rent | crime | population
 */

import { pool } from "../db/pool";
import { runIngestion, type IngestionResult } from "./runIngestion";
import { createHpiSource } from "./hpi/hpiSource";
import { createBoeSource } from "./boe/boeSource";
import { createOnsRentsSource } from "./ons/onsSource";
import { createPoliceSource } from "./police/policeSource";
import { createPopulationSource } from "./population/populationSource";

const RUNNERS: Record<string, () => Promise<IngestionResult>> = {
  price: () => runIngestion(pool, createHpiSource()),
  rates: () => runIngestion(pool, createBoeSource()),
  rent: () => runIngestion(pool, createOnsRentsSource()),
  crime: () => runIngestion(pool, createPoliceSource()),
  population: () => runIngestion(pool, createPopulationSource()),
};

async function main() {
  const id = process.argv[2];
  const run = id ? RUNNERS[id] : undefined;
  if (!run) {
    console.error(`Usage: npm run ingest --workspace api -- <source>\nSources: ${Object.keys(RUNNERS).join(", ")}`);
    process.exitCode = 2;
    return;
  }
  const result = await run();
  console.log(JSON.stringify(result, null, 2));
  if (result.status === "failed") process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
