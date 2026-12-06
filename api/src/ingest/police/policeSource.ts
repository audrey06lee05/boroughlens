/**
 * policeSource.ts
 * The Police UK crime data source. Discovery is one cheap request to
 * crime-last-updated. Download fetches 12 months for every borough, several
 * requests at a time but never faster than the rate limiter allows (splitting
 * busy areas), and keeps only counts per category.
 * A borough-month with no crimes at all is treated as missing data.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { DataSource } from "../types";
import { fetchWithRetry } from "../fetchWithRetry";
import { polygonsOf, type Polygon } from "./geometry";
import { createRateLimiter, type RateLimiter } from "./rateLimiter";
import { API_BASE, countByCategory, fetchCrimesInArea, type StreetCrime } from "./fetchCrimes";

export type CrimeCountRow = { gssCode: string; month: string; category: string; count: number };
export type ParsedCrime = { rows: CrimeCountRow[]; dataTo: string };
export type Borough = { gssCode: string; name: string; polygons: Polygon[] };

const BOUNDARIES_FILE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../db/seed-data/london-boroughs.geojson",
);

export function loadBoroughs(file = BOUNDARIES_FILE): Borough[] {
  const geo = JSON.parse(readFileSync(file, "utf8"));
  return geo.features
    .filter((f: { properties: { LAD25CD: string } }) => /^E09/.test(f.properties.LAD25CD) && f.properties.LAD25CD !== "E09000001")
    .map((f: { properties: { LAD25CD: string; LAD25NM: string }; geometry: Parameters<typeof polygonsOf>[0] }) => ({
      gssCode: f.properties.LAD25CD,
      name: f.properties.LAD25NM,
      polygons: polygonsOf(f.geometry),
    }));
}

export function monthsEndingAt(latest: string, count: number): string[] {
  const [y, m] = latest.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (count - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

const LastUpdatedSchema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

const retryOn = (status: number) => status === 429 || (status >= 500 && status !== 503);

function rateLimitedGetJson(limiter: RateLimiter) {
  return async (url: string): Promise<unknown> => {
    const res = await fetchWithRetry(url, {
      retryOn,
      retries: 6,
      baseDelayMs: 2000,
      timeoutMs: 60_000,
      beforeAttempt: () => limiter.take(),
    });
    return res.json();
  };
}

type Options = {
  getJson?: (url: string) => Promise<unknown>;
  limiter?: RateLimiter;
  boroughs?: Borough[];
  months?: number;
  concurrency?: number;
  log?: (message: string) => void;
};

async function runPool<T>(items: T[], workers: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      await work(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(workers, items.length) }, worker));
}

export function createPoliceSource(options: Options = {}): DataSource<ParsedCrime, CrimeCountRow[]> {
  const limiter = options.limiter ?? createRateLimiter({ perSecond: 5, burst: 5 });
  const fetchJson = options.getJson ?? rateLimitedGetJson(limiter);
  const monthCount = options.months ?? 12;
  const log = options.log ?? console.log;

  return {
    id: "crime",

    async discover() {
      const { date } = LastUpdatedSchema.parse(await fetchJson(`${API_BASE}/crime-last-updated`));
      const version = date.slice(0, 7);
      return { version, url: `${API_BASE}/crimes-street/all-crime` };
    },

    async download(release) {
      const boroughs = options.boroughs ?? loadBoroughs();
      const months = monthsEndingAt(release.version, monthCount);
      const tasks = boroughs.flatMap((borough) => months.map((month) => ({ borough, month })));
      const rows: CrimeCountRow[] = [];
      let done = 0;

      await runPool(tasks, options.concurrency ?? 6, async ({ borough, month }) => {
        const crimes: StreetCrime[] = [];
        for (const polygon of borough.polygons) {
          crimes.push(...(await fetchCrimesInArea(polygon, month, { getJson: fetchJson })));
        }
        for (const [category, count] of countByCategory(crimes)) {
          rows.push({ gssCode: borough.gssCode, month: `${month}-01`, category, count });
        }
        done++;
        if (done % 12 === 0 || done === tasks.length) {
          log(`Crime: ${done}/${tasks.length} borough-months fetched`);
        }
      });
      return rows;
    },

    parse(rows, ctx) {
      if (rows.length === 0) throw new Error("No crime data returned");
      const dataTo = rows.reduce((max, r) => (r.month > max ? r.month : max), rows[0].month);
      const months = monthsEndingAt(dataTo.slice(0, 7), monthCount).map((m) => `${m}-01`);
      const present = new Set(rows.map((r) => `${r.gssCode}|${r.month}`));
      for (const code of ctx.boroughCodes) {
        for (const month of months) {
          if (!present.has(`${code}|${month}`)) {
            throw new Error(`No crimes returned for ${code} in ${month.slice(0, 7)}; the force's data may be missing`);
          }
        }
      }
      for (const r of rows) {
        if (!ctx.boroughCodes.has(r.gssCode)) throw new Error(`Unknown borough code: ${r.gssCode}`);
      }
      return { rows, dataTo };
    },

    async write(client, releaseId, parsed) {
      await client.query(
        `INSERT INTO crime_counts (release_id, gss_code, month, category, crime_count)
         SELECT $1, * FROM unnest($2::text[], $3::date[], $4::text[], $5::int[])`,
        [
          releaseId,
          parsed.rows.map((r) => r.gssCode),
          parsed.rows.map((r) => r.month),
          parsed.rows.map((r) => r.category),
          parsed.rows.map((r) => r.count),
        ],
      );
    },
  };
}
