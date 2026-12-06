/**
 * server.ts
 * Starts the API on PORT (default 3001) and shuts down gracefully on
 * SIGTERM/SIGINT: stop taking requests, finish in-flight ones, close the DB pool.
 */

import { pool } from "./db/pool";
import { createApp } from "./app";

const PORT = Number(process.env.PORT ?? 3001);

const server = createApp(pool).listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});

function shutdown(signal: string) {
  console.log(`${signal} received: finishing in-flight requests, then closing`);
  server.close(() => {
    pool.end().then(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
