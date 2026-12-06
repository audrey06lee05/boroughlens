/**
 * trendsRoutes.ts
 * GET /api/trends: monthly series for every borough for crime, rent and price.
 */

import { Router } from "express";
import type { Db } from "../app";
import { getTrendRows } from "./trendsRepository";
import { toSeries } from "./trendsService";

export function trendsRoutes(db: Db): Router {
  const router = Router();
  router.get("/trends", async (_req, res) => {
    const rows = await getTrendRows(db);
    res.set("Cache-Control", "public, max-age=300");
    res.json([...toSeries("crime", rows.crime), ...toSeries("rent", rows.rent), ...toSeries("price", rows.price)]);
  });
  return router;
}
