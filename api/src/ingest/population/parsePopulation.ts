/**
 * parsePopulation.ts
 * Streams the ONS mid-year population estimates workbook and returns each
 * London borough's population for every year in the time-series table (MYE4:
 * one "Mid-YYYY" column per year). Finds the table by its header row,
 * validates every value, and checks every borough has the latest year.
 */

import ExcelJS from "exceljs";
import { Readable } from "node:stream";
import { z } from "zod";

export type PopulationRow = { gssCode: string; year: number; population: number };

export type ParsedPopulation = { rows: PopulationRow[]; latestYear: number; dataTo: string };

const CITY_OF_LONDON = "E09000001";
const YEAR_HEADER = /^Mid-(\d{4})$/;
const MIN_YEAR_COLUMNS = 10; // the time-series table; the summary tables only have a few years

const RowSchema = z.object({
  gssCode: z.string().regex(/^E09\d{6}$/),
  year: z.number().int().min(2001).max(2100),
  population: z.number().int().positive(),
});

function cellValue(cell: unknown): unknown {
  if (cell && typeof cell === "object" && "result" in cell) return (cell as { result: unknown }).result;
  return cell;
}

function yearColumns(values: unknown[]): Map<number, number> | null {
  if (!values.includes("Code")) return null;
  const years = new Map<number, number>();
  values.forEach((v, col) => {
    const match = typeof v === "string" ? YEAR_HEADER.exec(v.trim()) : null;
    if (match) years.set(col, Number(match[1]));
  });
  return years.size >= MIN_YEAR_COLUMNS ? years : null;
}

export async function parsePopulation(file: Buffer, boroughCodes: ReadonlySet<string>): Promise<ParsedPopulation> {
  const reader = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from(file), {
    sharedStrings: "cache",
    worksheets: "emit",
    hyperlinks: "ignore",
    styles: "ignore",
    entries: "emit",
  });

  const rows: PopulationRow[] = [];
  const seen = new Set<string>();
  let tableDone = false;
  let years: Map<number, number> | null = null;

  try {
    for await (const worksheet of reader) {
      let codeCol = -1;
      for await (const row of worksheet) {
        if (tableDone) continue;
        const values = row.values as unknown[];

        if (codeCol === -1) {
          const found = yearColumns(values);
          if (found) {
            years = found;
            codeCol = values.indexOf("Code");
          }
          continue;
        }

        const code = values[codeCol];
        if (typeof code !== "string" || !code.startsWith("E09") || code === CITY_OF_LONDON) continue;
        if (!boroughCodes.has(code)) throw new Error(`Unknown borough code in population file: ${code}`);

        for (const [col, year] of years!) {
          const parsed = RowSchema.parse({ gssCode: code, year, population: cellValue(values[col]) });
          const key = `${code}|${year}`;
          if (seen.has(key)) throw new Error(`Duplicate population row for ${key}`);
          seen.add(key);
          rows.push(parsed);
        }
      }
      if (codeCol !== -1) tableDone = true;
    }
  } catch (err) {
    if (err instanceof TypeError) throw new Error(`Couldn't read the workbook structure: ${err.message}`);
    throw err;
  }

  if (!years) {
    throw new Error(`Population file has no table with a "Code" column and at least ${MIN_YEAR_COLUMNS} "Mid-YYYY" columns`);
  }
  if (rows.length === 0) throw new Error("Population file has no London borough rows");

  const latestYear = Math.max(...years.values());
  const withLatest = new Set(rows.filter((r) => r.year === latestYear).map((r) => r.gssCode));
  const missing = [...boroughCodes].filter((c) => !withLatest.has(c));
  if (missing.length > 0) throw new Error(`Mid-${latestYear} is missing boroughs: ${missing.join(", ")}`);

  return { rows, latestYear, dataTo: `${latestYear}-06-01` };
}
