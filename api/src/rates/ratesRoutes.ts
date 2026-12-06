/**
 * ratesRoutes.ts
 * GET /api/rates: the latest Bank of England 2-year fixed rate for each LTV band.
 */

import { Router } from "express";
import type { Db } from "../app";
import { getLatestRates } from "./ratesRepository";

export type MortgageRate = { ltvBand: number; ratePct: number; period: string };

export function toRates(rows: { ltv_band: number; rate_pct: string; period: string }[]): MortgageRate[] {
  return rows.map((r) => ({ ltvBand: Number(r.ltv_band), ratePct: Number(r.rate_pct), period: r.period }));
}

export function ratesRoutes(db: Db): Router {
  const router = Router();
  router.get("/rates", async (_req, res) => {
    res.set("Cache-Control", "public, max-age=300");
    res.json(toRates(await getLatestRates(db)));
  });
  return router;
}
