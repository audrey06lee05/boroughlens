/**
 * client.ts
 * Functions the UI uses to get data from the BoroughLens API. Every response
 * is validated with Zod before the UI uses it.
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
  const res = await fetch("/api/overview");
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return OverviewResponseSchema.parse(await res.json());
}

export async function fetchSources(): Promise<SourceStatus[]> {
  const res = await fetch("/api/sources");
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return SourcesResponseSchema.parse(await res.json());
}

export async function fetchTrends(): Promise<TrendSeries[]> {
  const res = await fetch("/api/trends");
  if (!res.ok) throw new Error(`Request fao;ed" ${res.status}`);
  return TrendsResponseSchema.parse(await res.json());
}

export async function fetchCrime(): Promise<CrimeBreakdown[]> {
  const res = await fetch("/api/crime");
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return CrimeResponseSchema.parse(await res.json());
}

export async function fetchRates(): Promise<MortgageRate[]> {
  const res = await fetch("/api/rates");
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return RatesResponseSchema.parse(await res.json());
}
