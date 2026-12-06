/**
 * overview.test.ts
 * Tests the overview mapping (string -> number, % -> fraction, nulls) and
 * the GET /api/overview route, including a database error becoming a safe 500.
 */

import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { createApp, type Db } from "../app";
import { toOverview } from "./overviewService";
import type { OverviewDbRow } from "./overviewRepository";

const hackney: OverviewDbRow = {
  gss_code: "E09000012",
  name: "Hackney",
  population: 259200,
  price_month: "2026-09",
  average_price: "630415.00",
  price_change_pct: "-3.20",
  price_published: "2026-11-18",
  rent_month: "2026-10",
  average_rent: 2680,
  rent_change_pct: "4.377068",
  rent_published: "2026-11-18",
};

const noData: OverviewDbRow = {
  ...hackney,
  gss_code: "E09000007",
  name: "Camden",
  price_month: null,
  average_price: null,
  price_change_pct: null,
  price_published: null,
  rent_month: null,
  average_rent: null,
  rent_change_pct: null,
  rent_published: null,
};

function dbReturning(rows: OverviewDbRow[]): Db {
  return { query: vi.fn(async () => ({ rows })) as unknown as Db["query"] };
}

describe("toOverview", () => {
  it("converts Postgres strings to numbers and percent to a fraction", () => {
    expect(toOverview([hackney])[0].averagePrice).toEqual({
      value: 630415,
      annualChange: -0.032,
      period: "2026-09",
      publishedAt: "2026-11-18",
    });
  });

  it("returns null for a borough with no price yet", () => {
    expect(toOverview([noData])[0].averagePrice).toBeNull();
  });

  it("keeps a missing annual change as null, not 0", () => {
    expect(toOverview([{ ...hackney, price_change_pct: null }])[0].averagePrice?.annualChange).toBeNull();
  });

  it("maps rent the same way as price", () => {
    expect(toOverview([hackney])[0].averageRent).toEqual({
      value: 2680,
      annualChange: 0.04377068,
      period: "2026-10",
      publishedAt: "2026-11-18",
    });
  });

  it("returns null for crime until that source is ingested", () => {
    expect(toOverview([hackney])[0].crimePer1000).toBeNull();
    expect(toOverview([noData])[0].averageRent).toBeNull();
  });
});

describe("GET /api/overview", () => {
  it("returns every borough as JSON with a cache header", async () => {
    const res = await request(createApp(dbReturning([noData, hackney]))).get("/api/overview");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[1].averagePrice.value).toBe(630415);
    expect(res.headers["cache-control"]).toBe("public, max-age=300");
  });

  it("returns a safe 500 when the database fails", async () => {
    const db: Db = { query: vi.fn(async () => { throw new Error("relation does not exist"); }) as unknown as Db["query"] };
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await request(createApp(db)).get("/api/overview");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal server error" });
    expect(JSON.stringify(res.body)).not.toContain("relation");
  });
});
