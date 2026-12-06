/**
 * ltv.test.ts
 * Unit tests for ltv.ts: LTV maths, band selection at and just over
 * a boundary, the over-95% case and invalid input.
 */

import { describe, it, expect } from "vitest";
import { loanToValue, ltvBand } from "./ltv";

describe("loanToValue", () => {
  it("is the share of the price that's borrowed", () => {
    expect(loanToValue(400_000, 60_000)).toBeCloseTo(85, 5);
  });

  it("rejects a deposit bigger than the price, or a zero price", () => {
    expect(() => loanToValue(400_000, 500_000)).toThrow(RangeError);
    expect(() => loanToValue(0, 0)).toThrow(RangeError);
  });
});

describe("ltvBand", () => {
  it("picks the smallest band the LTV fits under", () => {
    expect(ltvBand(50)).toBe(60);
    expect(ltvBand(85)).toBe(85);
    expect(ltvBand(85.01)).toBe(90);
  });

  it("returns null above 95%", () => {
    expect(ltvBand(96)).toBeNull();
  });
});
