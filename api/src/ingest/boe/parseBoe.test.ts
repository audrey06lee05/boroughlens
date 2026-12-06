/**
 * parseBoe.test.ts
 * Tests the BoE parser against the real download, plus inline CSVs for HTML
 * error pages, missing series, blank values, missing bands, bad rates and
 * duplicate months.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";
import { boeDateToMonth, parseBoeRates } from "./parseBoe";

const FIXTURE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../test/fixtures/boe-rates.csv");
const realCsv = readFileSync(FIXTURE, "utf8");
const HEADER = "DATE,IUMZICQ,IUMBV34,IUMZICR,IUMB482,IUM2WTL";

describe("boeDateToMonth", () => {
  it("turns an end-of-month BoE date into the 1st of that month", () => {
    expect(boeDateToMonth("31 Oct 2026")).toBe("2026-10-01");
    expect(boeDateToMonth("28 Feb 2026")).toBe("2026-02-01");
  });

  it("rejects anything else", () => {
    expect(() => boeDateToMonth("2026-10-31")).toThrow(/Unrecognised/);
    expect(() => boeDateToMonth("31 Okt 2026")).toThrow(/Unrecognised/);
  });
});

describe("parseBoeRates", () => {
  it("parses the real BoE download", () => {
    const { rows, dataTo } = parseBoeRates(realCsv);
    expect(dataTo).toBe("2026-10-01");
    expect(rows).toHaveLength(22 * 5);
    expect(rows).toContainEqual({ ltvBand: 75, month: "2026-09-01", ratePct: 5.13 });
  });

  it("detects an HTML error page that came back as 200 OK", () => {
    expect(() => parseBoeRates("<!DOCTYPE html><html>Access denied</html>")).toThrow(/HTML instead of CSV/);
  });

  it("rejects a file missing a series", () => {
    expect(() => parseBoeRates("DATE,IUMZICQ\n31 Oct 2026,5.25")).toThrow(/missing columns: IUMBV34/);
  });

  it("skips a blank value in an older month", () => {
    const csv = [HEADER, "30 Sep 2026,5.01,,5.26,5.37,5.7", "31 Oct 2026,5.25,5.39,5.47,5.6,5.88"].join("\n");
    expect(parseBoeRates(csv).rows).toHaveLength(9);
  });

  it("rejects a latest month with a missing band", () => {
    const csv = [HEADER, "31 Oct 2026,5.25,5.39,5.47,,5.88"].join("\n");
    expect(() => parseBoeRates(csv)).toThrow(/missing LTV bands: 90/);
  });

  it("rejects an impossible rate", () => {
    const csv = [HEADER, "31 Oct 2026,5.25,539,5.47,5.6,5.88"].join("\n");
    expect(() => parseBoeRates(csv)).toThrow();
  });

  it("rejects the same month twice", () => {
    const row = "31 Oct 2026,5.25,5.39,5.47,5.6,5.88";
    expect(() => parseBoeRates([HEADER, row, row].join("\n"))).toThrow(/Duplicate/);
  });
});
