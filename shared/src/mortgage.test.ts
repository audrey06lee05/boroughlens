/**
 * mortgage.test.ts
 * Unit tests for mortgage.ts: known values, the 0% rate case,
 * boundaries (start and end of the term) and invalid input.
 */

import { describe, it, expect } from "vitest";
import { monthlyPayment, remainingBalance } from "./mortgage";

describe("monthlyPayment", () => {
  it("matches a known value: £200k at 5% over 25 years", () => {
    expect(monthlyPayment(200_000, 5, 25)).toBeCloseTo(1169.18, 2);
  });

  it("handles a 0% rate without dividing by zero", () => {
    expect(monthlyPayment(200_000, 0, 25)).toBeCloseTo(666.67, 2);
  });

  it("returns 0 when nothing is borrowed", () => {
    expect(monthlyPayment(0, 5, 25)).toBe(0);
  });

  it("rejects invalid input", () => {
    expect(() => monthlyPayment(200_000, 5, 0)).toThrow(RangeError);
    expect(() => monthlyPayment(-1, 5, 25)).toThrow(RangeError);
    expect(() => monthlyPayment(200_000, -1, 25)).toThrow(RangeError);
  });
});

describe("remainingBalance", () => {
  it("is the full loan before any payments", () => {
    expect(remainingBalance(200_000, 5, 25, 0)).toBeCloseTo(200_000, 2);
  });

  it("is zero at the end of the term", () => {
    expect(remainingBalance(200_000, 5, 25, 300)).toBeCloseTo(0, 2);
  });

  it("matches a known value after 5 years", () => {
    expect(remainingBalance(200_000, 5, 25, 60)).toBeCloseTo(177_160.38, 2);
  });

  it("rejects months outside the term", () => {
    expect(() => remainingBalance(200_000, 5, 25, 301)).toThrow(RangeError);
  });
});