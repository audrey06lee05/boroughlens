/**
 * overviewRoutes.ts
 * GET /api/overview: every London borough with its latest metrics.
 */

import { Router } from "express";
import type { Db } from "../app";
import { getOverviewRows } from "./overviewRepository";
import { toOverview } from "./overviewService";

export function overviewRoutes(db: Db): Router {
  const router = Router();
  router.get("/overview", async (_req, res) => {
    const rows = await getOverviewRows(db);
    res.set("Cache-Control", "public, max-age=300");
    res.json(toOverview(rows));
  });
  return router;
}
