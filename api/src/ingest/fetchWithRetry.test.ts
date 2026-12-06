/**
 * fetchWithRetry.test.ts
 * Tests retry behaviour with a fake fetch and no real waiting: success,
 * retrying 5xx/429/network errors, not retrying 404, the retry limit,
 * growing delays, and the User-Agent header.
 */

import { describe, it, expect, vi } from "vitest";
import { fetchWithRetry, HttpError } from "./fetchWithRetry";

const noSleep = async () => {};

function fakeFetch(statuses: (number | "network")[]) {
  let call = 0;
  const fn = vi.fn(async () => {
    const s = statuses[Math.min(call++, statuses.length - 1)];
    if (s === "network") throw new TypeError("fetch failed");
    return new Response("ok", { status: s });
  });
  return fn as unknown as typeof fetch & typeof fn;
}

describe("fetchWithRetry", () => {
  it("returns straight away on success", async () => {
    const fetchFn = fakeFetch([200]);
    const res = await fetchWithRetry("https://x", { fetchFn, sleep: noSleep });
    expect(res.status).toBe(200);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("retries server errors and network failures, then succeeds", async () => {
    const fetchFn = fakeFetch([503, "network", 200]);
    const res = await fetchWithRetry("https://x", { fetchFn, sleep: noSleep });
    expect(res.status).toBe(200);
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it("retries 429 Too Many Requests", async () => {
    const fetchFn = fakeFetch([429, 200]);
    await fetchWithRetry("https://x", { fetchFn, sleep: noSleep });
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("does not retry a 404", async () => {
    const fetchFn = fakeFetch([404]);
    await expect(
      fetchWithRetry("https://x", { fetchFn, sleep: noSleep }),
    ).rejects.toThrow(HttpError);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("gives up after the retry limit", async () => {
    const fetchFn = fakeFetch([500]);
    await expect(
      fetchWithRetry("https://x", { fetchFn, sleep: noSleep, retries: 2 }),
    ).rejects.toThrow(/HTTP 500/);
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it("waits longer before each retry", async () => {
    const waits: number[] = [];
    const fetchFn = fakeFetch([500, 500, 500, 200]);
    await fetchWithRetry("https://x", {
      fetchFn,
      sleep: async (ms) => {
        waits.push(ms);
      },
      baseDelayMs: 100,
    });
    expect(waits).toHaveLength(3);
    expect(waits[0]).toBeGreaterThanOrEqual(50);
    expect(waits[0]).toBeLessThanOrEqual(100);
    expect(waits[2]).toBeGreaterThanOrEqual(200);
    expect(waits[2]).toBeLessThanOrEqual(400);
  });
});

describe("fetchWithRetry headers", () => {
  it("identifies itself with a User-Agent", async () => {
    const fetchFn = fakeFetch([200]);
    await fetchWithRetry("https://x", { fetchFn, sleep: noSleep });
    const init = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect((init[1].headers as Record<string, string>)["User-Agent"]).toContain("BoroughLens");
  });
});

describe("fetchWithRetry retryOn", () => {
  it("lets the caller stop retrying a status", async () => {
    const fetchFn = fakeFetch([503, 200]);
    await expect(
      fetchWithRetry("https://x", { fetchFn, sleep: noSleep, retryOn: (s) => s === 429 }),
    ).rejects.toThrow(/HTTP 503/);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});

describe("fetchWithRetry rate limiting", () => {
  it("waits at least as long as the server's Retry-After header", async () => {
    let call = 0;
    const fetchFn = (async () =>
      call++ === 0
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "7" } })
        : new Response("ok")) as unknown as typeof fetch;
    const waits: number[] = [];
    await fetchWithRetry("https://x", { fetchFn, baseDelayMs: 10, sleep: async (ms) => void waits.push(ms) });
    expect(waits[0]).toBe(7000);
  });

  it("runs beforeAttempt before every attempt, including retries", async () => {
    let tokens = 0;
    const fetchFn = fakeFetch([429, 500, 200]);
    await fetchWithRetry("https://x", { fetchFn, sleep: noSleep, beforeAttempt: async () => void tokens++ });
    expect(tokens).toBe(3);
  });
});
