/**
 * client.ts
 * Functions the UI uses to get data. For now they read mock JSON from
 * /public/mocks; later only the URLs change to point at the real API.
 */

import { OverviewResponseSchema } from "../types/overview";
import type { BoroughOverview } from "../types/overview";
import { SourcesResponseSchema } from "../types/sources";
import type { SourceStatus } from "../types/sources";
import { TrendsResponseSchema } from "../types/trends";
import type { TrendSeries } from "../types/trends";
import { CrimeResponseSchema } from "../types/crime";
import type { CrimeBreakdown } from "../types/crime";
import { RatesResponseSchema } from "../types/rates";
import type { MortgageRate } from "../types/rates";

export async function fetchOverview(): Promise<BoroughOverview[]> {
  const res = await fetch("/mocks/overview.json");
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return OverviewResponseSchema.parse(await res.json());
}

export async function fetchSources(): Promise<SourceStatus[]> {
  const res = await fetch("/mocks/sources.json");
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return SourcesResponseSchema.parse(await res.json());
}

export async function fetchTrends(): Promise<TrendSeries[]> {
  const res = await fetch("/mocks/trends.json");
  if (!res.ok) throw new Error(`Request fao;ed" ${res.status}`);
  return TrendsResponseSchema.parse(await res.json());
}

export async function fetchCrime(): Promise<CrimeBreakdown[]> {
  const res = await fetch("/mocks/crime.json");
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return CrimeResponseSchema.parse(await res.json());
}

export async function fetchRates(): Promise<MortgageRate[]> {
  const res = await fetch("/mocks/rates.json");
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return RatesResponseSchema.parse(await res.json());
}
