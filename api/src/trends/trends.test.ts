/**
 * trends.test.ts
 * Tests grouping monthly rows into series and the GET /api/trends route.
 */

import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { createApp, type Db } from "../app";
import { toSeries } from "./trendsService";

const rows = [
  { gss_code: "E09000012", period: "2026-08", value: 625847 },
  { gss_code: "E09000012", period: "2026-09", value: 630415 },
  { gss_code: "E09000007", period: "2026-09", value: 789180 },
];

describe("toSeries", () => {
  it("makes one series per borough, keeping month order", () => {
    const series = toSeries("price", rows);
    expect(series).toHaveLength(2);
    expect(series[0]).toEqual({
      code: "E09000012",
      metric: "price",
      points: [
        { period: "2026-08", value: 625847 },
        { period: "2026-09", value: 630415 },
      ],
    });
  });
});

describe("GET /api/trends", () => {
  it("returns series for all three metrics", async () => {
    const db: Db = { query: vi.fn(async () => ({ rows })) as unknown as Db["query"] };
    const res = await request(createApp(db)).get("/api/trends");
    expect(res.status).toBe(200);
    expect(new Set(res.body.map((s: { metric: string }) => s.metric))).toEqual(new Set(["crime", "rent", "price"]));
  });
});
