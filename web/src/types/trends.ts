/**
 * trends.ts
 * Defines the shape of the trend chart data: for each borough and
 * metric, a list of monthly values over the last 24 months.
 */

import { z } from "zod";

export const MetricIdSchema = z.enum(["crime", "rent", "price"]);

export const TrendPointSchema = z.object({
  period: z.string(),
  value: z.number(),
});

export const TrendSeriesSchema = z.object({
  code: z.string(),
  metric: MetricIdSchema,
  points: z.array(TrendPointSchema),
});

export const TrendsResponseSchema = z.array(TrendSeriesSchema);

export type MetricId = z.infer<typeof MetricIdSchema>;
export type TrendSeries = z.infer<typeof TrendSeriesSchema>;
