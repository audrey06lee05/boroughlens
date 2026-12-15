/**
 * overviewService.ts
 * Turns database rows into the API's BoroughOverview shape: numbers parsed
 * from Postgres strings, annual change as a fraction (-3.2% -> -0.032),
 * crime as a rate per 1,000 residents over 12 months (1 decimal place),
 * and null for metrics that haven't been ingested yet. populationYear is the
 * ONS estimate year used, or null when it's the Census 2021 fallback.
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
  populationYear: number | null;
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

function crimeMetric(row: OverviewDbRow): Metric | null {
  if (row.crimes_12m === null || row.crime_month === null || row.crime_published === null) return null;
  return {
    value: Math.round((row.crimes_12m / row.population) * 1000 * 10) / 10,
    annualChange: null,
    period: row.crime_month,
    publishedAt: row.crime_published,
  };
}

export function toOverview(rows: OverviewDbRow[]): BoroughOverview[] {
  return rows.map((row) => ({
    code: row.gss_code,
    name: row.name,
    population: row.population,
    populationYear: row.population_year,
    crimePer1000: crimeMetric(row),
    averageRent: metric(row.average_rent, row.rent_change_pct, row.rent_month, row.rent_published),
    averagePrice: metric(row.average_price, row.price_change_pct, row.price_month, row.price_published),
  }));
}
