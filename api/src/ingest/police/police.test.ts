/**
 * police.test.ts
 * Tests the Police UK helpers with no network: polygon formatting and
 * splitting, the rate limiter on a fake clock, recursive splitting on 503,
 * and de-duplicated counting.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";
import { HttpError } from "../fetchWithRetry";
import { boundingBox, polygonsOf, splitInFour, toPolyParam, type Polygon } from "./geometry";
import { createRateLimiter } from "./rateLimiter";
import { countByCategory, fetchCrimesInArea, MAX_SPLIT_DEPTH, type StreetCrime } from "./fetchCrimes";

const square: Polygon = [[[0, 51], [1, 51], [1, 52], [0, 52], [0, 51]]];
const noLimit = { take: async () => {} };

function crime(id: number, category = "burglary", persistent_id = `p${id}`): StreetCrime {
  return { id, persistent_id, category, month: "2026-09" };
}

describe("geometry", () => {
  it("writes lat,lng pairs (GeoJSON stores lng,lat) and drops the repeated closing point", () => {
    expect(toPolyParam(square)).toBe("51.00000,0.00000:51.00000,1.00000:52.00000,1.00000:52.00000,0.00000");
  });

  it("handles MultiPolygon boroughs like Greenwich", () => {
    expect(polygonsOf({ type: "MultiPolygon", coordinates: [square, square] })).toHaveLength(2);
    expect(polygonsOf({ type: "Polygon", coordinates: square })).toHaveLength(1);
  });

  it("splits an area into four pieces inside the original", () => {
    const parts = splitInFour(square);
    expect(parts).toHaveLength(4);
    for (const p of parts) {
      const [minLng, minLat, maxLng, maxLat] = boundingBox(p);
      expect(minLng).toBeGreaterThanOrEqual(0);
      expect(maxLng).toBeLessThanOrEqual(1);
      expect(minLat).toBeGreaterThanOrEqual(51);
      expect(maxLat).toBeLessThanOrEqual(52);
    }
  });

  it("splits every real borough into non-empty pieces", () => {
    const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../db/seed-data/london-boroughs.geojson");
    const geo = JSON.parse(readFileSync(file, "utf8"));
    for (const f of geo.features) {
      for (const polygon of polygonsOf(f.geometry)) {
        expect(splitInFour(polygon).length).toBeGreaterThan(0);
      }
    }
  });
});

describe("rate limiter", () => {
  it("allows a burst, then spaces requests out", async () => {
    let clock = 0;
    const waits: number[] = [];
    const limiter = createRateLimiter({
      perSecond: 2,
      burst: 2,
      now: () => clock,
      sleep: async (ms) => {
        waits.push(ms);
        clock += ms;
      },
    });
    for (let i = 0; i < 4; i++) await limiter.take();
    expect(waits).toHaveLength(2);
    expect(waits[0]).toBeCloseTo(500, 5);
    expect(clock).toBeCloseTo(1000, 5);
  });

  it("serves calls in order even when made at the same time", async () => {
    let clock = 0;
    const order: number[] = [];
    const limiter = createRateLimiter({ perSecond: 10, burst: 1, now: () => clock, sleep: async (ms) => void (clock += ms) });
    await Promise.all([1, 2, 3].map((n) => limiter.take().then(() => order.push(n))));
    expect(order).toEqual([1, 2, 3]);
  });
});

describe("fetchCrimesInArea", () => {
  it("returns the crimes when the area is small enough", async () => {
    const getJson = async () => [crime(1), crime(2)];
    expect(await fetchCrimesInArea(square, "2026-09", { getJson, limiter: noLimit })).toHaveLength(2);
  });

  it("splits the area on 503 and combines the pieces", async () => {
    const urls: string[] = [];
    let next = 0;
    const getJson = async (url: string) => {
      urls.push(url);
      if (urls.length === 1) throw new HttpError(503, url);
      return [crime(next++)];
    };
    const crimes = await fetchCrimesInArea(square, "2026-09", { getJson, limiter: noLimit });
    expect(urls).toHaveLength(5);
    expect(crimes).toHaveLength(4);
    expect(urls[0]).toContain("date=2026-09");
  });

  it("gives up after the maximum number of splits", async () => {
    const getJson = async (url: string) => {
      throw new HttpError(503, url);
    };
    await expect(fetchCrimesInArea(square, "2026-09", { getJson, limiter: noLimit })).rejects.toThrow(
      new RegExp(`after ${MAX_SPLIT_DEPTH} splits`),
    );
  });

  it("does not split on other errors", async () => {
    let calls = 0;
    const getJson = async (url: string) => {
      calls++;
      throw new HttpError(500, url);
    };
    await expect(fetchCrimesInArea(square, "2026-09", { getJson, limiter: noLimit })).rejects.toThrow(/HTTP 500/);
    expect(calls).toBe(1);
  });

  it("rejects a response that isn't a list of crimes", async () => {
    const getJson = async () => ({ error: "nope" });
    await expect(fetchCrimesInArea(square, "2026-09", { getJson, limiter: noLimit })).rejects.toThrow();
  });
});

describe("countByCategory", () => {
  it("counts each crime once even if two pieces returned it", () => {
    const counts = countByCategory([crime(1), crime(1), crime(2, "robbery")]);
    expect(counts.get("burglary")).toBe(1);
    expect(counts.get("robbery")).toBe(1);
  });

  it("uses the numeric id when persistent_id is empty (anti-social behaviour)", () => {
    const asb = (id: number) => crime(id, "anti-social-behaviour", "");
    expect(countByCategory([asb(7), asb(7), asb(8)]).get("anti-social-behaviour")).toBe(2);
  });
});
