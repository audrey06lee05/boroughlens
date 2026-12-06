/**
 * parseHpi.test.ts
 * Tests parseHpi.ts against the real September 2026 sample, plus small
 * inline CSVs for each edge case: skipped areas, blank changes, missing
 * columns, missing boroughs, duplicates, bad prices and unknown codes.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";
import { parseHpiAveragePrices } from "./parseHpi";

const FIXTURE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../test/fixtures/hpi-sample-2026-09.csv",
);
const realCsv = readFileSync(FIXTURE, "utf8");
const HEADER =
  "Date,Region_Name,Area_Code,Average_Price,Monthly_Change,Annual_Change,Average_Price_SA";
const BOROUGHS = new Set(
  Array.from({ length: 32 }, (_, i) => `E09${String(i + 2).padStart(6, "0")}`),
);

function latestMonthRows(
  month: string,
  codes: Iterable<string>,
  price = "500000",
  annual = "1.5",
): string[] {
  return [...codes].map((c) => `${month},Borough,${c},${price},0.1,${annual},`);
}

describe("parseHpiAveragePrices", () => {
  it("parses the real September 2026 sample", () => {
    const { rows, dataTo } = parseHpiAveragePrices(realCsv, BOROUGHS);
    expect(dataTo).toBe("2026-09-01");
    expect(rows).toHaveLength(32 * 24);
    expect(
      rows.find((r) => r.gssCode === "E09000012" && r.month === "2026-09-01"),
    ).toEqual({
      gssCode: "E09000012",
      month: "2026-09-01",
      averagePrice: 630415,
      annualChangePct: -3.2,
    });
  });

  it("ignores national rows and the City of London", () => {
    const csv = [
      HEADER,
      "2026-09-01,England,E92000001,300000,0.1,1,",
      "2026-09-01,City of London,E09000001,663585,-10,-17.3,",
      ...latestMonthRows("2026-09-01", BOROUGHS),
    ].join("\n");
    const { rows } = parseHpiAveragePrices(csv, BOROUGHS);
    expect(rows).toHaveLength(32);
    expect(rows.some((r) => r.gssCode === "E09000001")).toBe(false);
  });

  it("treats a blank annual change as null", () => {
    const csv = [
      HEADER,
      ...latestMonthRows("2026-09-01", BOROUGHS, "500000", ""),
    ].join("\n");
    expect(
      parseHpiAveragePrices(csv, BOROUGHS).rows[0].annualChangePct,
    ).toBeNull();
  });

  it("rejects missing columns", () => {
    expect(() =>
      parseHpiAveragePrices("Date,Area_Code\n2026-09-01,E09000002", BOROUGHS),
    ).toThrow(/missing columns: Average_Price, Annual_Change/);
  });

  it("rejects a latest month that's missing a borough", () => {
    const codes = [...BOROUGHS].slice(1);
    const csv = [HEADER, ...latestMonthRows("2026-09-01", codes)].join("\n");
    expect(() => parseHpiAveragePrices(csv, BOROUGHS)).toThrow(
      /missing boroughs: E09000002/,
    );
  });

  it("rejects duplicate rows for the same borough and month", () => {
    const csv = [
      HEADER,
      ...latestMonthRows("2026-09-01", BOROUGHS),
      "2026-09-01,Borough,E09000002,1,0,0,",
    ].join("\n");
    expect(() => parseHpiAveragePrices(csv, BOROUGHS)).toThrow(/Duplicate/);
  });

  it("rejects a non-numeric or zero price", () => {
    const bad = latestMonthRows("2026-09-01", BOROUGHS);
    bad[0] = "2026-09-01,Borough,E09000002,abc,0,0,";
    expect(() =>
      parseHpiAveragePrices([HEADER, ...bad].join("\n"), BOROUGHS),
    ).toThrow();
    bad[0] = "2026-09-01,Borough,E09000002,0,0,0,";
    expect(() =>
      parseHpiAveragePrices([HEADER, ...bad].join("\n"), BOROUGHS),
    ).toThrow();
  });

  it("rejects a borough code that isn't in the areas table", () => {
    const csv = [
      HEADER,
      ...latestMonthRows("2026-09-01", BOROUGHS),
      "2026-09-01,Mystery,E09000099,1,0,0,",
    ].join("\n");
    expect(() => parseHpiAveragePrices(csv, BOROUGHS)).toThrow(
      /Unknown borough code/,
    );
  });
});
