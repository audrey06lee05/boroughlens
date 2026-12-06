/**
 * app.ts
 * Builds the Express app: routes, JSON 404s and a safe error handler.
 * Takes the database as a parameter so tests can pass a fake one.
 */

import express, { type ErrorRequestHandler } from "express";
import type { Pool } from "pg";
import { overviewRoutes } from "./overview/overviewRoutes";
import { sourcesRoutes } from "./sources/sourcesRoutes";
import { ratesRoutes } from "./rates/ratesRoutes";
import { crimeRoutes } from "./crime/crimeRoutes";
import { trendsRoutes } from "./trends/trendsRoutes";

export type Db = Pick<Pool, "query">;

export function createApp(db: Db) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json());

  app.get("/api/health", async (_req, res) => {
    try {
      await db.query("SELECT 1");
      res.json({ status: "ok" });
    } catch {
      res.status(503).json({ status: "unavailable", reason: "database" });
    }
  });

  app.use("/api", overviewRoutes(db));
  app.use("/api", sourcesRoutes(db));
  app.use("/api", ratesRoutes(db));
  app.use("/api", crimeRoutes(db));
  app.use("/api", trendsRoutes(db));

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  };
  app.use(errorHandler);

  return app;
}
