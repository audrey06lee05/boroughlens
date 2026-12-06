/**
 * overviewService.ts
 * Turns database rows into the API's BoroughOverview shape: numbers parsed
 * from Postgres strings, annual change as a fraction (-3.2% -> -0.032),
 * and null for metrics that haven't been ingested yet.
 */

import type { OverviewDbRow } from "./overviewRepository";

export type Metric = {
  value: number;
  annualChange: number | null;
  period: string;
  publishedAt: string;
};

export type BoroughOverview = {
  code: string;
  name: string;
  population: number;
  crimePer1000: Metric | null;
  averageRent: Metric | null;
  averagePrice: Metric | null;
};

function priceMetric(row: OverviewDbRow): Metric | null {
  if (row.average_price === null || row.price_month === null || row.price_published === null) return null;
  return {
    value: Number(row.average_price),
    annualChange: row.annual_change_pct === null ? null : Number(row.annual_change_pct) / 100,
    period: row.price_month,
    publishedAt: row.price_published,
  };
}

export function toOverview(rows: OverviewDbRow[]): BoroughOverview[] {
  return rows.map((row) => ({
    code: row.gss_code,
    name: row.name,
    population: row.population,
    crimePer1000: null,
    averageRent: null,
    averagePrice: priceMetric(row),
  }));
}
