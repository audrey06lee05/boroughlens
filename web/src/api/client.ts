/**
 * client.ts
 * Functions the UI uses to get data from the BoroughLens API. Every response
 * is validated with Zod before the UI uses it. waitForApi() polls the health
 * check first, because the free hosted API sleeps when idle and takes up to
 * about a minute to wake.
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
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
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

const WAKE_TIMEOUT_MS = 90_000;
const WAKE_RETRY_MS = 3_000;

export async function waitForApi(): Promise<void> {
  const deadline = Date.now() + WAKE_TIMEOUT_MS;
  while (true) {
    try {
      const res = await fetch("/api/health");
      if (res.ok) return;
    } catch {
      // network error while the server starts up: try again
    }
    if (Date.now() > deadline) {
      throw new Error("The server didn't respond. Please refresh to try again.");
    }
    await new Promise((resolve) => setTimeout(resolve, WAKE_RETRY_MS));
  }
}
