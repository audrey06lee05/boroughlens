/**
 * crimeRoutes.ts
 * GET /api/crime: crimes per 1,000 residents by category for every borough.
 */

import { Router } from "express";
import type { Db } from "../app";
import { getCrimeRows } from "./crimeRepository";
import { toCrimeBreakdowns } from "./crimeService";

export function crimeRoutes(db: Db): Router {
  const router = Router();
  router.get("/crime", async (_req, res) => {
    res.set("Cache-Control", "public, max-age=300");
    res.json(toCrimeBreakdowns(await getCrimeRows(db)));
  });
  return router;
}
