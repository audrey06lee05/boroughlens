/**
 * app.test.ts
 * Tests the Express app with fake databases: healthy, database down,
 * unknown routes, and no x-powered-by header.
 */

import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp, type Db } from "./app";

const healthyDb: Db = { query: (async () => ({ rows: [] })) as unknown as Db["query"] };
const brokenDb: Db = {
  query: (async () => {
    throw new Error("connection refused");
  }) as unknown as Db["query"],
};

describe("API app", () => {
  it("reports healthy when the database answers", async () => {
    const res = await request(createApp(healthyDb)).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("returns 503 when the database is down", async () => {
    const res = await request(createApp(brokenDb)).get("/api/health");
    expect(res.status).toBe(503);
    expect(res.body.status).toBe("unavailable");
  });

  it("returns JSON 404 for unknown API routes", async () => {
    const res = await request(createApp(healthyDb)).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Not found" });
  });

  it("does not advertise Express in its headers", async () => {
    const res = await request(createApp(healthyDb)).get("/api/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });
});
