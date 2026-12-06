/**
 * pool.ts
 * The shared Postgres connection pool for the API and worker.
 * Fails fast at startup if DATABASE_URL is missing.
 */

import pg from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not set. Copy .env.example to .env in the project root.",
  );
}

export const pool = new pg.Pool({ connectionString });
