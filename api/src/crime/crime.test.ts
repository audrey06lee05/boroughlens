/**
 * crime.test.ts
 * Tests grouping Police UK categories, per-1,000 rates, zero-filled groups in
 * a fixed order, and the GET /api/crime route.
 */

import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { createApp, type Db } from "../app";
import { toCrimeBreakdowns, CATEGORY_GROUPS, OTHER_LABEL } from "./crimeService";
import type { CrimeDbRow } from "./crimeRepository";

const base = { population: 200000, period_from: "2025-10", period_to: "2026-09" };
const rows: CrimeDbRow[] = [
  { ...base, gss_code: "E09000033", category: "violent-crime", crimes: 20000 },
  { ...base, gss_code: "E09000033", category: "drugs", crimes: 1000 },
  { ...base, gss_code: "E09000033", category: "robbery", crimes: 1000 },
  { ...base, gss_code: "E09000012", category: "burglary", crimes: 400 },
];

describe("toCrimeBreakdowns", () => {
  it("converts totals to a rate per 1,000 residents", () => {
    const westminster = toCrimeBreakdowns(rows).find((b) => b.code === "E09000033")!;
    expect(westminster.categories.find((c) => c.category === "Violence & sexual offences")?.per1000).toBe(100);
  });

  it("adds categories without their own group into Other", () => {
    const westminster = toCrimeBreakdowns(rows).find((b) => b.code === "E09000033")!;
    expect(westminster.categories.find((c) => c.category === OTHER_LABEL)?.per1000).toBe(10);
  });

  it("returns every group for every borough, zeros included, in the same order", () => {
    const result = toCrimeBreakdowns(rows);
    const order = [...CATEGORY_GROUPS.map((g) => g.label), OTHER_LABEL];
    for (const b of result) expect(b.categories.map((c) => c.category)).toEqual(order);
    const hackney = result.find((b) => b.code === "E09000012")!;
    expect(hackney.categories.find((c) => c.category === "Shoplifting")?.per1000).toBe(0);
  });

  it("keeps the period", () => {
    expect(toCrimeBreakdowns(rows)[0]).toMatchObject({ periodFrom: "2025-10", periodTo: "2026-09" });
  });
});

describe("GET /api/crime", () => {
  it("returns breakdowns as JSON", async () => {
    const db: Db = { query: vi.fn(async () => ({ rows })) as unknown as Db["query"] };
    const res = await request(createApp(db)).get("/api/crime");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });
});
