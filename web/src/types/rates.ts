/**
 * rates.ts
 * Defines the shape of Bank of England average quoted mortgage rates:
 * one rate per loan-to-value band.
 */

import { z } from "zod";

export const MortgageRateSchema = z.object({
  ltvBand: z.union([
    z.literal(60),
    z.literal(75),
    z.literal(85),
    z.literal(90),
    z.literal(95),
  ]),
  ratePct: z.number(),
  period: z.string(),
});

export const RatesResponseSchema = z.array(MortgageRateSchema);

export type MortgageRate = z.infer<typeof MortgageRateSchema>;
