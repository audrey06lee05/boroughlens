/**
 * sourcesRoutes.ts
 * GET /api/sources: freshness and last-import status for every data source.
 */

import { Router } from "express";
import type { Db } from "../app";
import { getSourceRows } from "./sourcesRepository";
import { toSourceStatuses } from "./sourcesService";

export function sourcesRoutes(db: Db): Router {
  const router = Router();
  router.get("/sources", async (_req, res) => {
    const rows = await getSourceRows(db);
    res.set("Cache-Control", "no-cache");
    res.json(toSourceStatuses(rows));
  });
  return router;
}
