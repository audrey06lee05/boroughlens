/**
 * parseCensus.test.ts
 * Unit tests for parseCensus.ts using small inline CSVs: the happy path,
 * quoted commas, excluding the City of London, wrong row counts,
 * changed columns and bad numbers.
 */

import { describe, it, expect } from "vitest";
import { parseLondonBoroughs } from "./parseCensus";

const HEADER =
  '"date","geography","geography code","Residence type: Total; measures: Value"';

function londonRows(count: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const code = `E09${String(i + 2).padStart(6, "0")}`;
    return `2021,Borough ${i + 2},${code},${200000 + i}`;
  });
}

function csv(lines: string[]): string {
  return [HEADER, ...lines].join("\n");
}

describe("parseLondonBoroughs", () => {
  it("returns the 32 boroughs with their populations", () => {
    const rows = parseLondonBoroughs(csv(londonRows(32)));
    expect(rows).toHaveLength(32);
    expect(rows[0]).toEqual({
      gssCode: "E09000002",
      name: "Borough 2",
      population: 200000,
    });
  });

  it("skips the City of London and areas outside London", () => {
    const lines = [
      '2021,"Bristol, City of",E06000023,472400',
      "2021,City of London,E09000001,8600",
      ...londonRows(32),
    ];
    const rows = parseLondonBoroughs(csv(lines));
    expect(rows).toHaveLength(32);
    expect(rows.some((r) => r.gssCode === "E09000001")).toBe(false);
  });

  it("rejects a file with the wrong number of boroughs", () => {
    expect(() => parseLondonBoroughs(csv(londonRows(31)))).toThrow(
      /Expected 32/,
    );
  });

  it("rejects a file whose columns have changed", () => {
    expect(() => parseLondonBoroughs("a,b,c\n1,2,3")).toThrow(
      /Unexpected CSV columns/,
    );
  });

  it("rejects a population that isn't a positive whole number", () => {
    const lines = londonRows(32);
    lines[0] = "2021,Borough 2,E09000002,not-a-number";
    expect(() => parseLondonBoroughs(csv(lines))).toThrow();
  });
});
