/**
 * stampDuty.test.ts
 * Unit tests for stampDuty.ts: worked examples, exact band boundaries,
 * the first-time buyer cliff edge at £500k, and invalid input.
 */

import { describe, it, expect } from "vitest";
import { stampDuty } from "./stampDuty";

describe("stampDuty: standard rates", () => {
  it("is 0 at or below £125k", () => {
    expect(stampDuty(0, false)).toBe(0);
    expect(stampDuty(125_000, false)).toBe(0);
  });

  it("matches the worked example: £295k = £4,750", () => {
    expect(stampDuty(295_000, false)).toBe(4_750);
  });

  it("is correct exactly at each band boundary", () => {
    expect(stampDuty(250_000, false)).toBe(2_500);
    expect(stampDuty(925_000, false)).toBe(36_250);
    expect(stampDuty(1_500_000, false)).toBe(93_750);
  });

  it("uses the 12% band above £1.5m", () => {
    expect(stampDuty(2_000_000, false)).toBe(153_750);
  });
});

describe("stampDuty: first-time buyer relief", () => {
  it("is 0 up to £300k", () => {
    expect(stampDuty(295_000, true)).toBe(0);
    expect(stampDuty(300_000, true)).toBe(0);
  });

  it("charges 5% between £300k and £500k", () => {
    expect(stampDuty(400_000, true)).toBe(5_000);
    expect(stampDuty(500_000, true)).toBe(10_000);
  });

  it("loses all relief above £500k (the cliff edge)", () => {
    expect(stampDuty(500_001, true)).toBe(15_000);
    expect(stampDuty(500_001, true)).toBe(stampDuty(500_001, false));
  });
});

describe("stampDuty: invalid input", () => {
  it("rejects a negative price", () => {
    expect(() => stampDuty(-1, false)).toThrow(RangeError);
  });
});
