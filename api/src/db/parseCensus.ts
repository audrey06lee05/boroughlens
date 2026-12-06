/**
 * parseCensus.ts
 * Parses the ONS Census 2021 TS001 local-authority CSV and returns the
 * 32 London boroughs with their populations. Finds columns by name,
 * validates every row, and checks exactly 32 boroughs were found.
 */

import { parse } from "csv-parse/sync";
import { z } from "zod";

export type AreaRow = { gssCode: string; name: string; population: number };

const RowSchema = z.object({
  gssCode: z.string().regex(/^E09\d{6}$/),
  name: z.string().min(1),
  population: z.number().int().positive(),
});

export const CITY_OF_LONDON = "E09000001";
export const EXPECTED_BOROUGHS = 32;

export function parseLondonBoroughs(csvText: string): AreaRow[] {
  const records: Record<string, string>[] = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
  });
  if (records.length === 0) throw new Error("CSV has no data rows");

  const headers = Object.keys(records[0]);
  const codeCol = headers.find(
    (h) => h.trim().toLowerCase() === "geography code",
  );
  const nameCol = headers.find((h) => h.trim().toLowerCase() === "geography");
  const totalCol = headers.find((h) =>
    h.toLowerCase().startsWith("residence type: total"),
  );
  if (!codeCol || !nameCol || !totalCol) {
    throw new Error(`Unexpected CSV columns. Found: ${headers.join(" | ")}`);
  }

  const rows = records
    .filter(
      (r) => r[codeCol].startsWith("E09") && r[codeCol] !== CITY_OF_LONDON,
    )
    .map((r) =>
      RowSchema.parse({
        gssCode: r[codeCol].trim(),
        name: r[nameCol].trim(),
        population: Number(r[totalCol]),
      }),
    );

  if (rows.length !== EXPECTED_BOROUGHS) {
    throw new Error(
      `Expected ${EXPECTED_BOROUGHS} London boroughs, found ${rows.length}`,
    );
  }
  return rows;
}
