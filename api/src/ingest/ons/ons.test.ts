/**
 * ons.test.ts
 * Tests the ONS parser against a real extract of the October 2026 workbook,
 * plus small generated workbooks for each edge case, and the dataset-page
 * link finder.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { describe, it, expect } from "vitest";
import { parseOnsRents } from "./parseOnsRents";
import { findLatestFile } from "./onsSource";

const FIXTURE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../test/fixtures/ons-rents-sample-2026-10.xlsx");
const realXlsx = readFileSync(FIXTURE);
const BOROUGHS = new Set(Array.from({ length: 32 }, (_, i) => `E09${String(i + 2).padStart(6, "0")}`));
const HEADER = ["Time period", "Area code", "Area name", "Region or country name", "Index", "Monthly change", "Annual change", "Rental price"];
const OCT = new Date(Date.UTC(2026, 9, 1));

function zipRank(name: string): number {
  if (name === "[Content_Types].xml") return 0;
  if (name.startsWith("_rels/")) return 1;
  if (name.startsWith("docProps/")) return 2;
  if (name === "xl/workbook.xml") return 3;
  if (name.startsWith("xl/_rels/")) return 4;
  if (name.startsWith("xl/worksheets/")) return 6;
  return 5;
}

async function inExcelOrder(file: Buffer): Promise<Buffer> {
  const src = await JSZip.loadAsync(file);
  const out = new JSZip();
  const names = Object.keys(src.files).filter((n) => !src.files[n].dir);
  for (const name of names.sort((a, b) => zipRank(a) - zipRank(b))) {
    out.file(name, await src.files[name].async("uint8array"));
  }
  return out.generateAsync({ type: "nodebuffer" });
}

async function workbook(rows: unknown[][], header = HEADER): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Table 1");
  ws.addRow(["Title row"]);
  ws.addRow(header);
  rows.forEach((r) => ws.addRow(r));
  return inExcelOrder(Buffer.from(await wb.xlsx.writeBuffer()));
}

function boroughRows(codes: Iterable<string>, rent: unknown = 2000, annual: unknown = 4.1): unknown[][] {
  return [...codes].map((c) => [OCT, c, "Borough", "London", 130, 0.3, annual, rent]);
}

describe("parseOnsRents", () => {
  it("parses the real October 2026 extract", async () => {
    const { rows, dataTo } = await parseOnsRents(realXlsx, BOROUGHS);
    expect(dataTo).toBe("2026-10-01");
    expect(rows).toHaveLength(32 * 24);
    const hackney = rows.find((r) => r.gssCode === "E09000012" && r.month === "2026-10-01");
    expect(hackney?.averageRent).toBe(2680);
    expect(hackney?.annualChangePct).toBeCloseTo(4.377068, 6);
  });

  it("finds the header row below title rows and ignores other areas", async () => {
    const rows = [[OCT, "K02000001", "United Kingdom", "[z]", 130, 0.2, 3.8, 1406], [OCT, "[z]", "NI BRMA", "Northern Ireland", "[x]", "[x]", "[x]", "[x]"], ...boroughRows(BOROUGHS)];
    expect((await parseOnsRents(await workbook(rows), BOROUGHS)).rows).toHaveLength(32);
  });

  it("treats [x] (not available) as null", async () => {
    const { rows } = await parseOnsRents(await workbook(boroughRows(BOROUGHS, 2000, "[x]")), BOROUGHS);
    expect(rows[0].annualChangePct).toBeNull();
  });

  it("rejects a missing rent rather than storing it", async () => {
    await expect(parseOnsRents(await workbook(boroughRows(BOROUGHS, "[x]")), BOROUGHS)).rejects.toThrow();
  });

  it("rejects a workbook without the expected table", async () => {
    await expect(parseOnsRents(await workbook(boroughRows(BOROUGHS), ["Date", "Code", "Rent"]), BOROUGHS)).rejects.toThrow(/no table with columns/);
  });

  it("rejects a latest month that's missing a borough", async () => {
    const rows = boroughRows([...BOROUGHS].slice(1));
    await expect(parseOnsRents(await workbook(rows), BOROUGHS)).rejects.toThrow(/missing boroughs: E09000002/);
  });

  it("rejects a date cell that isn't a date", async () => {
    const rows = boroughRows(BOROUGHS);
    rows[0][0] = "Oct 2026";
    await expect(parseOnsRents(await workbook(rows), BOROUGHS)).rejects.toThrow(/Expected a date/);
  });
});

describe("workbook structure", () => {
  it("gives a clear error for a workbook whose parts are in an unexpected order", async () => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("Table 1").addRow(HEADER);
    const raw = Buffer.from(await wb.xlsx.writeBuffer());
    await expect(parseOnsRents(raw, BOROUGHS)).rejects.toThrow(/Couldn.t read the workbook|no table with columns|no London borough rows/);
  });
});

describe("Excel serial dates", () => {
  it("reads a date stored as an Excel day number", async () => {
    const rows = boroughRows(BOROUGHS).map((r) => [46296, ...r.slice(1)]);
    const { dataTo } = await parseOnsRents(await workbook(rows), BOROUGHS);
    expect(dataTo).toBe("2026-10-01");
  });
});

describe("findLatestFile", () => {
  it("finds the first xlsx link and its edition", () => {
    const html = `<a href="/file?uri=/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics/18november2026/priceindexofprivaterentsukmonthlypricestatistics10.xlsx">xlsx</a>
                  <a href="/file?uri=/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics/22october2026/priceindexofprivaterentsukmonthlypricestatistics9.xlsx">older</a>`;
    expect(findLatestFile(html)).toEqual({
      edition: "18november2026",
      url: "https://www.ons.gov.uk/file?uri=/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics/18november2026/priceindexofprivaterentsukmonthlypricestatistics10.xlsx",
    });
  });

  it("skips the 'current' alias and uses the dated edition", () => {
    const html = `<a href="/file?uri=/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics/current/priceindexofprivaterentsukmonthlypricestatistics10.xlsx">xlsx</a>
                  <a href="/file?uri=/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics/18november2026/priceindexofprivaterentsukmonthlypricestatistics10.xlsx">xlsx</a>`;
    expect(findLatestFile(html)?.edition).toBe("18november2026");
  });

  it("returns null when the page has no link", () => {
    expect(findLatestFile("<html>Maintenance</html>")).toBeNull();
  });
});
