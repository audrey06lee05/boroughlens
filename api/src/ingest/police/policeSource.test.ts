/**
 * policeSource.test.ts
 * Tests the Police UK source with a fake API: discovery from
 * crime-last-updated, the 12-month window, counting per borough and month,
 * splitting busy areas, and rejecting missing or unknown data.
 */

import { describe, it, expect } from "vitest";
import { HttpError } from "../fetchWithRetry";
import { createPoliceSource, loadBoroughs, monthsEndingAt, type Borough } from "./policeSource";

const noLimit = { take: async () => {} };
const square = [[[0, 51], [1, 51], [1, 52], [0, 52], [0, 51]]] as Borough["polygons"][number];
const boroughs: Borough[] = [
  { gssCode: "E09000002", name: "A", polygons: [square] },
  { gssCode: "E09000003", name: "B", polygons: [square, square] },
];
const codes = new Set(boroughs.map((b) => b.gssCode));
let nextId = 1;

function fakeApi(opts: { latest?: string; empty?: string; tooBigOnce?: boolean } = {}) {
  const calls: string[] = [];
  let tooBig = opts.tooBigOnce ?? false;
  const getJson = async (url: string) => {
    calls.push(url);
    if (url.endsWith("crime-last-updated")) return { date: `${opts.latest ?? "2026-10"}-01` };
    if (tooBig) {
      tooBig = false;
      throw new HttpError(503, url);
    }
    if (opts.empty && url.includes(`date=${opts.empty}`)) return [];
    const id = nextId++;
    return [
      { id, persistent_id: `p${id}`, category: "burglary", month: "x" },
      { id: id + 1000, persistent_id: "", category: "anti-social-behaviour", month: "x" },
    ];
  };
  return { getJson, calls };
}

describe("monthsEndingAt", () => {
  it("returns the last N months, oldest first, across a year boundary", () => {
    expect(monthsEndingAt("2026-02", 4)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
});

describe("police source", () => {
  it("discovers the latest month from crime-last-updated", async () => {
    const { getJson } = fakeApi({ latest: "2026-10" });
    const source = createPoliceSource({ getJson, limiter: noLimit, boroughs, log: () => {} });
    expect(await source.discover()).toMatchObject({ version: "2026-10" });
  });

  it("fetches every borough, month and polygon piece, and counts per category", async () => {
    const { getJson, calls } = fakeApi();
    const source = createPoliceSource({ getJson, limiter: noLimit, boroughs, months: 3, log: () => {} });
    const rows = await source.download({ version: "2026-10", url: "" });
    expect(calls).toHaveLength(3 * 1 + 3 * 2);
    const parsed = await source.parse(rows, { boroughCodes: codes });
    expect(parsed.dataTo).toBe("2026-10-01");
    const b = parsed.rows.filter((r) => r.gssCode === "E09000003" && r.month === "2026-10-01");
    expect(b.find((r) => r.category === "burglary")?.count).toBe(2);
  });

  it("runs requests in parallel up to the concurrency limit", async () => {
    let inFlight = 0;
    let peak = 0;
    const getJson = async (url: string) => {
      if (url.endsWith("crime-last-updated")) return { date: "2026-10-01" };
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return [{ id: nextId++, persistent_id: "", category: "burglary", month: "x" }];
    };
    const source = createPoliceSource({ getJson, limiter: noLimit, boroughs, months: 6, concurrency: 3, log: () => {} });
    await source.download({ version: "2026-10", url: "" });
    expect(peak).toBe(3);
  });

  it("splits a busy area and still counts it", async () => {
    const { getJson, calls } = fakeApi({ tooBigOnce: true });
    const source = createPoliceSource({ getJson, limiter: noLimit, boroughs: [boroughs[0]], months: 1, log: () => {} });
    const rows = await source.download({ version: "2026-10", url: "" });
    expect(calls).toHaveLength(5);
    expect(rows.find((r) => r.category === "burglary")?.count).toBe(4);
  });

  it("rejects a borough-month with no crimes as missing data", async () => {
    const { getJson } = fakeApi({ empty: "2026-09" });
    const source = createPoliceSource({ getJson, limiter: noLimit, boroughs, months: 3, log: () => {} });
    const rows = await source.download({ version: "2026-10", url: "" });
    await expect(async () => source.parse(rows, { boroughCodes: codes })).rejects.toThrow(/No crimes returned for E09000002 in 2026-09/);
  });

  it("rejects a borough that isn't in the areas table", async () => {
    const { getJson } = fakeApi();
    const source = createPoliceSource({ getJson, limiter: noLimit, boroughs, months: 1, log: () => {} });
    const rows = await source.download({ version: "2026-10", url: "" });
    await expect(async () => source.parse(rows, { boroughCodes: new Set(["E09000002"]) })).rejects.toThrow(/Unknown borough/);
  });

  it("loads the 32 real boroughs from the boundaries file, without the City of London", () => {
    const real = loadBoroughs();
    expect(real).toHaveLength(32);
    expect(real.some((b) => b.gssCode === "E09000001")).toBe(false);
    expect(real.find((b) => b.name === "Greenwich")?.polygons).toHaveLength(2);
  });
});
