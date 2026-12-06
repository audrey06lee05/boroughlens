/**
 * parseHpi.ts
 * Parses the UK HPI "Average prices" CSV into rows for the house_prices table.
 * Keeps the 32 London boroughs only, validates every row, rejects duplicates
 * and unknown codes, and checks every borough is present in the latest month.
 */

import { parse } from "csv-parse/sync";
import { z } from "zod";

export type HpiRow = {
  gssCode: string;
  month: string;
  averagePrice: number;
  annualChangePct: number | null;
};

export type ParsedHpi = { rows: HpiRow[]; dataTo: string };

const CITY_OF_LONDON = "E09000001";
const REQUIRED_COLUMNS = [
  "Date",
  "Area_Code",
  "Average_Price",
  "Annual_Change",
] as const;

const RowSchema = z.object({
  gssCode: z.string().regex(/^E09\d{6}$/),
  month: z.string().regex(/^\d{4}-\d{2}-01$/),
  averagePrice: z.number().positive(),
  annualChangePct: z.number().nullable(),
});

function toNumberOrNull(text: string): number | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : Number(trimmed);
}

export function parseHpiAveragePrices(
  csvText: string,
  boroughCodes: ReadonlySet<string>,
): ParsedHpi {
  const records: Record<string, string>[] = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
  });
  if (records.length === 0) throw new Error("HPI file has no data rows");

  const headers = Object.keys(records[0]);
  const missing = REQUIRED_COLUMNS.filter((c) => !headers.includes(c));
  if (missing.length > 0) {
    throw new Error(
      `HPI file is missing columns: ${missing.join(", ")}. Found: ${headers.join(", ")}`,
    );
  }

  const rows: HpiRow[] = [];
  const seen = new Set<string>();
  for (const r of records) {
    const code = r.Area_Code.trim();
    if (!code.startsWith("E09") || code === CITY_OF_LONDON) continue;
    if (!boroughCodes.has(code))
      throw new Error(`Unknown borough code in HPI file: ${code}`);

    const row = RowSchema.parse({
      gssCode: code,
      month: r.Date.trim(),
      averagePrice: toNumberOrNull(r.Average_Price),
      annualChangePct: toNumberOrNull(r.Annual_Change),
    });

    const key = `${row.gssCode}|${row.month}`;
    if (seen.has(key)) throw new Error(`Duplicate HPI row for ${key}`);
    seen.add(key);
    rows.push(row);
  }

  if (rows.length === 0) throw new Error("HPI file has no London borough rows");
  const dataTo = rows.reduce(
    (max, r) => (r.month > max ? r.month : max),
    rows[0].month,
  );

  const latestCodes = new Set(
    rows.filter((r) => r.month === dataTo).map((r) => r.gssCode),
  );
  const missingBoroughs = [...boroughCodes].filter((c) => !latestCodes.has(c));
  if (missingBoroughs.length > 0) {
    throw new Error(
      `Latest month ${dataTo} is missing boroughs: ${missingBoroughs.join(", ")}`,
    );
  }

  return { rows, dataTo };
}
