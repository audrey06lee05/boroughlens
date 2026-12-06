/**
 * rentVsBuy.test.ts
 * Unit tests for rentVsBuy.ts: the cost breakdown, capital vs interest,
 * rent growth, cash buyers, horizons longer than the mortgage, invalid input.
 */

import { describe, it, expect } from "vitest";
import { compareRentVsBuy } from "./rentVsBuy";
import type { RentVsBuyInput } from "./rentVsBuy";

const base: RentVsBuyInput = {
  price: 400_000,
  deposit: 60_000,
  annualRatePct: 5,
  termYears: 25,
  monthlyRent: 2_000,
  years: 5,
  rentGrowthPct: 0,
  firstTimeBuyer: true,
};

describe("compareRentVsBuy", () => {
  it("adds up the unrecoverable costs of buying", () => {
    const r = compareRentVsBuy(base);
    expect(r.loan).toBe(340_000);
    expect(r.stampDuty).toBe(5_000);
    expect(r.maintenance).toBe(20_000);
    expect(r.interestPaid).toBeCloseTo(80_429.01, 2);
    expect(r.buyCost).toBeCloseTo(r.interestPaid + 5_000 + 2_500 + 20_000, 6);
  });

  it("splits payments into interest and capital", () => {
    const r = compareRentVsBuy(base);
    expect(r.capitalRepaid).toBeCloseTo(38_827.36, 2);
    expect(r.monthlyPayment * 60).toBeCloseTo(
      r.interestPaid + r.capitalRepaid,
      6,
    );
  });

  it("sums rent with yearly growth", () => {
    expect(compareRentVsBuy(base).rentCost).toBe(120_000);
    expect(
      compareRentVsBuy({ ...base, years: 2, rentGrowthPct: 3 }).rentCost,
    ).toBeCloseTo(48_720, 6);
  });

  it("has no interest for a cash buyer", () => {
    expect(compareRentVsBuy({ ...base, deposit: 400_000 }).interestPaid).toBe(
      0,
    );
  });

  it("stops counting mortgage payments once the term ends", () => {
    const r = compareRentVsBuy({
      ...base,
      price: 200_000,
      deposit: 0,
      termYears: 10,
      years: 15,
    });
    expect(r.capitalRepaid).toBeCloseTo(200_000, 2);
  });

  it("rejects invalid input", () => {
    expect(() => compareRentVsBuy({ ...base, deposit: 500_000 })).toThrow(
      RangeError,
    );
    expect(() => compareRentVsBuy({ ...base, years: 0 })).toThrow(RangeError);
    expect(() => compareRentVsBuy({ ...base, monthlyRent: -1 })).toThrow(
      RangeError,
    );
  });
});
