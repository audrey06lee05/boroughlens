/**
 * trendsService.ts
 * Groups monthly rows into one series per borough per metric, the shape the
 * trend chart expects: { code, metric, points: [{ period, value }] }.
 */

import type { TrendDbRow } from "./trendsRepository";

export type MetricId = "crime" | "rent" | "price";
export type TrendSeries = { code: string; metric: MetricId; points: { period: string; value: number }[] };

export function toSeries(metric: MetricId, rows: TrendDbRow[]): TrendSeries[] {
  const byCode = new Map<string, TrendSeries>();
  for (const row of rows) {
    let series = byCode.get(row.gss_code);
    if (!series) {
      series = { code: row.gss_code, metric, points: [] };
      byCode.set(row.gss_code, series);
    }
    series.points.push({ period: row.period, value: Number(row.value) });
  }
  return [...byCode.values()];
}
