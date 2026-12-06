/**
 * calculator.ts
 * Zod schema for the rent vs buy calculator's saved state, used to
 * validate what's loaded back from localStorage.
 */

import { z } from "zod";

export const RentVsBuyInputSchema = z.object({
  price: z.number().nonnegative(),
  deposit: z.number().nonnegative(),
  annualRatePct: z.number().nonnegative(),
  termYears: z.number().positive(),
  monthlyRent: z.number().nonnegative(),
  years: z.number().positive(),
  rentGrowthPct: z.number(),
  firstTimeBuyer: z.boolean(),
});

export const SavedCalcSchema = z.object({
  code: z.string(),
  inputs: RentVsBuyInputSchema,
  overrideRate: z.boolean(),
});
