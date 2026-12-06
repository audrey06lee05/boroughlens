/**
 * parseOnsRents.ts
 * Streams the ONS Price Index of Private Rents workbook (about 18 MB) and returns
 * average monthly rent per London borough per month. Finds the table by its
 * header row, handles [x] markers and Excel date numbers, and validates every row.
 */

import ExcelJS from "exceljs";
import { Readable } from "node:stream";
import { z } from "zod";

export type RentRow = {
  gssCode: string;
  month: string;
  averageRent: number;
  annualChangePct: number | null;
};

export type ParsedRents = { rows: RentRow[]; dataTo: string };

const CITY_OF_LONDON = "E09000001";
const REQUIRED = [
  "Time period",
  "Area code",
  "Rental price",
  "Annual change",
] as const;
type Column = (typeof REQUIRED)[number];

const RowSchema = z.object({
  gssCode: z.string().regex(/^E09\d{6}$/),
  month: z.string().regex(/^\d{4}-\d{2}-01$/),
  averageRent: z.number().int().positive(),
  annualChangePct: z.number().nullable(),
});

const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
const MS_PER_DAY = 86_400_000;

function toMonth(cell: unknown): string {
  const date =
    cell instanceof Date
      ? cell
      : typeof cell === "number"
        ? new Date(EXCEL_EPOCH_MS + cell * MS_PER_DAY)
        : null;
  if (!date || Number.isNaN(date.getTime())) {
    throw new Error(`Expected a date in "Time period", got: ${String(cell)}`);
  }
  return `${date.toISOString().slice(0, 7)}-01`;
}

function toNumberOrNull(cell: unknown): number | null {
  if (typeof cell === "number") return cell;
  if (
    cell === "[x]" ||
    cell === "[z]" ||
    cell === null ||
    cell === undefined ||
    cell === ""
  )
    return null;
  return Number.NaN;
}

export async function parseOnsRents(
  file: Buffer,
  boroughCodes: ReadonlySet<string>,
): Promise<ParsedRents> {
  const reader = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from(file), {
    sharedStrings: "cache",
    worksheets: "emit",
    hyperlinks: "ignore",
    styles: "ignore",
    entries: "emit",
  });

  const rows: RentRow[] = [];
  const seen = new Set<string>();
  let foundTable = false;

  try {
    for await (const worksheet of reader) {
      let columns: Record<Column, number> | null = null;
      for await (const row of worksheet) {
        const values = row.values as unknown[];
        if (!columns) {
          if (REQUIRED.every((name) => values.includes(name))) {
            columns = Object.fromEntries(
              REQUIRED.map((name) => [name, values.indexOf(name)]),
            ) as Record<Column, number>;
            foundTable = true;
          }
          continue;
        }

        const code = values[columns["Area code"]];
        if (
          typeof code !== "string" ||
          !code.startsWith("E09") ||
          code === CITY_OF_LONDON
        )
          continue;
        if (!boroughCodes.has(code))
          throw new Error(`Unknown borough code in ONS file: ${code}`);

        const parsed = RowSchema.parse({
          gssCode: code,
          month: toMonth(values[columns["Time period"]]),
          averageRent: toNumberOrNull(values[columns["Rental price"]]),
          annualChangePct: toNumberOrNull(values[columns["Annual change"]]),
        });

        const key = `${parsed.gssCode}|${parsed.month}`;
        if (seen.has(key)) throw new Error(`Duplicate ONS row for ${key}`);
        seen.add(key);
        rows.push(parsed);
      }
    }
  } catch (err) {
    if (err instanceof TypeError) {
      throw new Error(`Couldn't read the workbook structure: ${err.message}`);
    }
    throw err;
  }

  if (!foundTable)
    throw new Error(
      `ONS file has no table with columns: ${REQUIRED.join(", ")}`,
    );
  if (rows.length === 0) throw new Error("ONS file has no London borough rows");

  const dataTo = rows.reduce(
    (max, r) => (r.month > max ? r.month : max),
    rows[0].month,
  );
  const latest = new Set(
    rows.filter((r) => r.month === dataTo).map((r) => r.gssCode),
  );
  const missing = [...boroughCodes].filter((c) => !latest.has(c));
  if (missing.length > 0)
    throw new Error(
      `Latest month ${dataTo} is missing boroughs: ${missing.join(", ")}`,
    );

  return { rows, dataTo };
}
