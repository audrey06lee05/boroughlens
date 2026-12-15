/**
 * sources.test.ts
 * Tests the source-status mapping (labels, stale thresholds, nulls for
 * never-imported sources, no raw error text) and the GET /api/sources route.
 */

import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { createApp, type Db } from "../app";
import { toSourceStatuses } from "./sourcesService";
import type { SourceDbRow } from "./sourcesRepository";

const rows: SourceDbRow[] = [
  { id: "crime", data_to: null, updated: null, last_failed: null, last_error: null },
  { id: "rent", data_to: null, updated: null, last_failed: "2026-12-01", last_error: "HTTP 500" },
  { id: "price", data_to: "2026-09", updated: "2026-12-06", last_failed: null, last_error: null },
  { id: "rates", data_to: null, updated: null, last_failed: null, last_error: null },
  { id: "population", data_to: "2025-06", updated: "2026-12-08", last_failed: null, last_error: null },
];

describe("toSourceStatuses", () => {
  it("adds labels and keeps the dates", () => {
    expect(toSourceStatuses(rows)[2]).toEqual({
      id: "price",
      label: "House prices · UK HPI",
      dataTo: "2026-09",
      publishedAt: "2026-12-06",
      lastImportFailedAt: null,
      staleAfterDays: 90,
    });
  });

  it("gives the yearly population source a longer stale threshold", () => {
    const population = toSourceStatuses(rows)[4];
    expect(population.label).toBe("Population · ONS");
    expect(population.staleAfterDays).toBeGreaterThan(365);
  });

  it("returns nulls for a source that has never been imported", () => {
    const crime = toSourceStatuses(rows)[0];
    expect(crime.dataTo).toBeNull();
    expect(crime.publishedAt).toBeNull();
  });

  it("reports a failed import but never sends the raw error text", () => {
    const rent = toSourceStatuses(rows)[1];
    expect(rent.lastImportFailedAt).toBe("2026-12-01");
    expect(JSON.stringify(rent)).not.toContain("HTTP 500");
  });
});

describe("GET /api/sources", () => {
  it("returns every source and is never cached", async () => {
    const db: Db = { query: vi.fn(async () => ({ rows })) as unknown as Db["query"] };
    const res = await request(createApp(db)).get("/api/sources");
    expect(res.status).toBe(200);
    expect(res.body.map((s: { id: string }) => s.id)).toEqual(["crime", "rent", "price", "rates", "population"]);
    expect(res.headers["cache-control"]).toBe("no-cache");
  });
});
