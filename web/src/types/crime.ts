/**
 * crime.ts
 * Defines the shape of the crime-by-category data: for each borough,
 * reported crimes per 1,000 residents in each Police UK category.
 */

import { z } from "zod";

export const CrimeCategorySchema = z.object({
  category: z.string(),
  per1000: z.number(),
});

export const CrimeBreakdownSchema = z.object({
  code: z.string(),
  periodFrom: z.string(),
  periodTo: z.string(),
  categories: z.array(CrimeCategorySchema),
});

export const CrimeResponseSchema = z.array(CrimeBreakdownSchema);

export type CrimeBreakdown = z.infer<typeof CrimeBreakdownSchema>;
