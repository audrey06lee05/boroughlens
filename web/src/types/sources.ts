/**
 * sources.ts
 * Defines the shape of the data-freshness info: one entry per data
 * source (crime, rent, prices, mortgage rates, population), with dates and
 * each source's stale threshold, used to show "Up to date" or "Stale".
 */

import { z } from "zod";

export const SourceStatusSchema = z.object({
  id: z.enum(["crime", "rent", "price", "rates", "population"]),
  label: z.string(),
  dataTo: z.string().nullable(),
  publishedAt: z.string().nullable(),
  lastImportFailedAt: z.string().nullable(),
  staleAfterDays: z.number(),
});

export const SourcesResponseSchema = z.array(SourceStatusSchema);
export type SourceStatus = z.infer<typeof SourceStatusSchema>;
