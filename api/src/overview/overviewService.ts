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

function metric(
  value: string | number | null,
  changePct: string | null,
  period: string | null,
  publishedAt: string | null,
): Metric | null {
  if (value === null || period === null || publishedAt === null) return null;
  return {
    value: Number(value),
    annualChange: changePct === null ? null : Number((Number(changePct) / 100).toFixed(8)),
    period,
    publishedAt,
  };
}

export function toOverview(rows: OverviewDbRow[]): BoroughOverview[] {
  return rows.map((row) => ({
    code: row.gss_code,
    name: row.name,
    population: row.population,
    crimePer1000: null,
    averageRent: metric(row.average_rent, row.rent_change_pct, row.rent_month, row.rent_published),
    averagePrice: metric(row.average_price, row.price_change_pct, row.price_month, row.price_published),
  }));
}
