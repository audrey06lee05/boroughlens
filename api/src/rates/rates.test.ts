/**
 * rates.test.ts
 * Tests the rates mapping (Postgres strings to numbers) and GET /api/rates.
 */

import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { createApp, type Db } from "../app";
import { toRates } from "./ratesRoutes";

const rows = [
  { ltv_band: 60, rate_pct: "5.25", period: "2026-10" },
  { ltv_band: 95, rate_pct: "5.88", period: "2026-10" },
];

describe("rates", () => {
  it("converts NUMERIC strings to numbers", () => {
    expect(toRates(rows)[0]).toEqual({ ltvBand: 60, ratePct: 5.25, period: "2026-10" });
  });

  it("GET /api/rates returns the latest rate per band", async () => {
    const db: Db = { query: vi.fn(async () => ({ rows })) as unknown as Db["query"] };
    const res = await request(createApp(db)).get("/api/rates");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[1]).toEqual({ ltvBand: 95, ratePct: 5.88, period: "2026-10" });
  });

  it("returns an empty list before any rates are imported", async () => {
    const db: Db = { query: vi.fn(async () => ({ rows: [] })) as unknown as Db["query"] };
    const res = await request(createApp(db)).get("/api/rates");
    expect(res.body).toEqual([]);
  });
});
