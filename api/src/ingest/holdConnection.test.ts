/**
 * holdConnection.test.ts
 * Tests the lock-connection heartbeat with a fake client and fake timers:
 * it pings every interval, records a dropped connection (error event or
 * failed ping), and stops cleanly.
 */

import { EventEmitter } from "node:events";
import type { PoolClient } from "pg";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { holdConnection } from "./holdConnection";

function fakeClient(query = vi.fn().mockResolvedValue({ rows: [] })) {
  const client = Object.assign(new EventEmitter(), { query });
  return { client: client as unknown as PoolClient, query, emitter: client };
}

describe("holdConnection", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("sends SELECT 1 every interval while held", async () => {
    const { client, query } = fakeClient();
    const held = holdConnection(client, 60_000);
    await vi.advanceTimersByTimeAsync(3 * 60_000);
    expect(query).toHaveBeenCalledTimes(3);
    expect(query).toHaveBeenCalledWith("SELECT 1");
    held.stop();
  });

  it("stops pinging and removes its listener after stop()", async () => {
    const { client, query, emitter } = fakeClient();
    const held = holdConnection(client, 60_000);
    held.stop();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(query).not.toHaveBeenCalled();
    expect(emitter.listenerCount("error")).toBe(0);
  });

  it("records a connection error instead of letting it crash the process", () => {
    const { client, emitter } = fakeClient();
    const held = holdConnection(client);
    expect(() => emitter.emit("error", new Error("terminating connection due to administrator command"))).not.toThrow();
    expect(held.isLost()).toBe(true);
    expect(() => held.check()).toThrow(/Lost the database connection holding the import lock: terminating connection/);
    held.stop();
  });

  it("records a failed heartbeat", async () => {
    const { client } = fakeClient(vi.fn().mockRejectedValue(new Error("Connection terminated unexpectedly")));
    const held = holdConnection(client, 60_000);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(held.isLost()).toBe(true);
    expect(() => held.check()).toThrow(/Connection terminated unexpectedly/);
    held.stop();
  });

  it("passes check() while the connection is healthy", async () => {
    const { client } = fakeClient();
    const held = holdConnection(client, 60_000);
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(() => held.check()).not.toThrow();
    held.stop();
  });
});
