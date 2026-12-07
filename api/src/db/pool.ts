/**
 * pool.ts
 * The shared Postgres connection pool for the API, migrations, seeding and
 * ingestion. Locally, DATABASE_URL comes from the root .env file; when deployed
 * (Render, GitHub Actions) it comes from the environment and there is no .env.
 * Fails fast at startup if DATABASE_URL is missing.
 */

import pg from "pg";

try {
  process.loadEnvFile(new URL("../../../.env", import.meta.url));
} catch (err) {
  if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not set. Locally, copy .env.example to .env in the project root.",
  );
}

export const pool = new pg.Pool({ connectionString });
