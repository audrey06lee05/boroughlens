/**
 * fetchCrimes.ts
 * Fetches all street-level crimes in an area for one month. If the area has
 * more than 10,000 crimes the API answers 503, so the area is split into four
 * and each piece is fetched (recursively). Then de-duplicates and counts.
 */

import { z } from "zod";
import { HttpError } from "../fetchWithRetry";
import { splitInFour, toPolyParam, type Polygon } from "./geometry";
import type { RateLimiter } from "./rateLimiter";

export const API_BASE = "https://data.police.uk/api";
export const MAX_SPLIT_DEPTH = 4;

const CrimeSchema = z.object({
  id: z.number(),
  persistent_id: z.string(),
  category: z.string(),
  month: z.string(),
});
export type StreetCrime = z.infer<typeof CrimeSchema>;

export type CrimeFetcher = {
  getJson(url: string): Promise<unknown>;
  limiter: RateLimiter;
};

export function crimesUrl(polygon: Polygon, month: string): string {
  return `${API_BASE}/crimes-street/all-crime?date=${month}&poly=${toPolyParam(polygon)}`;
}

export async function fetchCrimesInArea(
  polygon: Polygon,
  month: string,
  fetcher: CrimeFetcher,
  depth = 0,
): Promise<StreetCrime[]> {
  await fetcher.limiter.take();
  try {
    return z.array(CrimeSchema).parse(await fetcher.getJson(crimesUrl(polygon, month)));
  } catch (err) {
    if (!(err instanceof HttpError) || err.status !== 503) throw err;
    if (depth >= MAX_SPLIT_DEPTH) {
      throw new Error(`Area still has over 10,000 crimes after ${MAX_SPLIT_DEPTH} splits (${month})`);
    }
    const results: StreetCrime[] = [];
    for (const part of splitInFour(polygon)) {
      results.push(...(await fetchCrimesInArea(part, month, fetcher, depth + 1)));
    }
    return results;
  }
}

export function countByCategory(crimes: StreetCrime[]): Map<string, number> {
  const seen = new Set<string>();
  const counts = new Map<string, number>();
  for (const crime of crimes) {
    const key = crime.persistent_id !== "" ? crime.persistent_id : `id:${crime.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    counts.set(crime.category, (counts.get(crime.category) ?? 0) + 1);
  }
  return counts;
}
