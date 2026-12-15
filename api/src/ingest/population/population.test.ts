/**
 * population.test.ts
 * Tests the population parser against a real extract of the mid-2025 ONS
 * workbook, plus small generated workbooks for each edge case, and the
 * dataset-page link finder.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import { describe, it, expect } from "vitest";
import { parsePopulation } from "./parsePopulation";
import { findLatestEdition } from "./populationSource";
import { inExcelOrder } from "../../../test/excel";

const FIXTURE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../test/fixtures/population-sample-mid-2025.xlsx");
const realXlsx = readFileSync(FIXTURE);
const BOROUGHS = new Set(Array.from({ length: 32 }, (_, i) => `E09${String(i + 2).padStart(6, "0")}`));
const YEARS = Array.from({ length: 10 }, (_, i) => 2025 - i); // 2025 down to 2016
const HEADER = ["Code", "Name", "Geography", ...YEARS.map((y) => `Mid-${y}`)];

async function workbook(rows: unknown[][], header = HEADER): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("MYE4");
  ws.addRow(["MYE4: Population estimates"]);
  ws.addRow(header);
  rows.forEach((r) => ws.addRow(r));
  return inExcelOrder(Buffer.from(await wb.xlsx.writeBuffer()));
}

function boroughRows(codes: Iterable<string>, value: unknown = 250_000): unknown[][] {
  return [...codes].map((c) => [c, "Borough", "London Borough", ...YEARS.map(() => value)]);
}

describe("parsePopulation", () => {
  it("parses the real mid-2025 extract, skipping the summary table", async () => {
    const { rows, latestYear, dataTo } = await parsePopulation(realXlsx, BOROUGHS);
    expect(latestYear).toBe(2025);
    expect(dataTo).toBe("2025-06-01");
    expect(rows).toHaveLength(32 * 15); // mid-2011 to mid-2025
    const hackney = (year: number) => rows.find((r) => r.gssCode === "E09000012" && r.year === year)?.population;
    expect(hackney(2025)).toBe(266241);
    expect(hackney(2011)).toBe(247182);
  });

  it("ignores City of London and non-London areas", async () => {
    const rows = [["K04000001", "ENGLAND AND WALES", "Country", ...YEARS.map(() => 62_000_000)], ["E09000001", "City of London", "London Borough", ...YEARS.map(() => 10_000)], ...boroughRows(BOROUGHS)];
    const parsed = await parsePopulation(await workbook(rows), BOROUGHS);
    expect(parsed.rows).toHaveLength(32 * 10);
    expect(parsed.rows.some((r) => r.gssCode === "E09000001")).toBe(false);
  });

  it("reads formula cells by their calculated value", async () => {
    const rows = boroughRows(BOROUGHS).map((r) => [r[0], r[1], r[2], { formula: "250000+1", result: 250_001 }, ...r.slice(4)]);
    const parsed = await parsePopulation(await workbook(rows), BOROUGHS);
    expect(parsed.rows.find((r) => r.year === 2025)?.population).toBe(250_001);
  });

  it("rejects a missing or non-numeric population", async () => {
    await expect(parsePopulation(await workbook(boroughRows(BOROUGHS, "[x]")), BOROUGHS)).rejects.toThrow();
  });

  it("rejects a file where a borough is missing", async () => {
    const some = [...BOROUGHS].slice(1);
    await expect(parsePopulation(await workbook(boroughRows(some)), BOROUGHS)).rejects.toThrow(/missing boroughs: E09000002/);
  });

  it("rejects an unknown London code", async () => {
    const rows = [...boroughRows(BOROUGHS), ["E09000099", "Nowhere", "London Borough", ...YEARS.map(() => 1000)]];
    await expect(parsePopulation(await workbook(rows), BOROUGHS)).rejects.toThrow(/Unknown borough code/);
  });

  it("rejects a workbook without the time-series table", async () => {
    const shortHeader = ["Code", "Name", "Geography", "Mid-2025", "Mid-2024"];
    await expect(parsePopulation(await workbook(boroughRows(BOROUGHS), shortHeader), BOROUGHS)).rejects.toThrow(/Mid-YYYY/);
  });
});

describe("findLatestEdition", () => {
  const base = "/file?uri=/peoplepopulationandcommunity/populationandmigration/populationestimates/datasets/estimatesofthepopulationforenglandandwales";

  it("picks the newest local-authority edition, whatever the spelling of its folder", () => {
    const html = `
      <a href="${base}/mid20242023localauthorityboundaries/mye24tablesew.xlsx">Mid-2024</a>
      <a href="${base}/mid20252023localauthorityboundaries/mye25tablesew.xlsx">Mid-2025</a>
      <a href="${base}/mid20222023localauthorityboundaires/mye22tablesew2023geogs.xlsx">Mid-2022</a>
      <a href="${base}/mid2011tomid2025detailedtimeseries/myebtablesenglandwales20112025.xlsx">Detailed</a>`;
    expect(findLatestEdition(html)).toEqual({
      year: 2025,
      url: `https://www.ons.gov.uk${base}/mid20252023localauthorityboundaries/mye25tablesew.xlsx`,
    });
  });

  it("returns null when there's no edition link", () => {
    expect(findLatestEdition("<html>nothing here</html>")).toBeNull();
  });
});
