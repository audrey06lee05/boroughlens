/**
 * parseBoe.ts
 * Parses the Bank of England quoted-rates CSV (five 2-year fixed series, one
 * per LTV band). Detects HTML error pages, converts end-of-month dates to the
 * 1st, validates rates, and checks every band is present in the latest month.
 */

import { parse } from "csv-parse/sync";
import { z } from "zod";

export const SERIES_TO_BAND = {
  IUMZICQ: 60,
  IUMBV34: 75,
  IUMZICR: 85,
  IUMB482: 90,
  IUM2WTL: 95,
} as const;

export type LtvBand = (typeof SERIES_TO_BAND)[keyof typeof SERIES_TO_BAND];
export type RateRow = { ltvBand: LtvBand; month: string; ratePct: number };
export type ParsedRates = { rows: RateRow[]; dataTo: string };

const MONTHS: Record<string, string> = {
  Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06",
  Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12",
};

export function boeDateToMonth(text: string): string {
  const match = /^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/.exec(text.trim());
  const mm = match ? MONTHS[match[2]] : undefined;
  if (!match || !mm) throw new Error(`Unrecognised BoE date: "${text}"`);
  return `${match[3]}-${mm}-01`;
}

const RateSchema = z.number().min(0).max(30);

export function parseBoeRates(csvText: string): ParsedRates {
  if (csvText.trimStart().startsWith("<")) {
    throw new Error("Received HTML instead of CSV (blocked or error page)");
  }
  const records: Record<string, string>[] = parse(csvText, { columns: true, skip_empty_lines: true, bom: true, trim: true });
  if (records.length === 0) throw new Error("BoE file has no data rows");

  const headers = Object.keys(records[0]);
  const missing = ["DATE", ...Object.keys(SERIES_TO_BAND)].filter((c) => !headers.includes(c));
  if (missing.length > 0) {
    throw new Error(`BoE file is missing columns: ${missing.join(", ")}. Found: ${headers.join(", ")}`);
  }

  const rows: RateRow[] = [];
  const months = new Set<string>();
  for (const r of records) {
    const month = boeDateToMonth(r.DATE);
    if (months.has(month)) throw new Error(`Duplicate BoE month: ${month}`);
    months.add(month);
    for (const [code, band] of Object.entries(SERIES_TO_BAND)) {
      const raw = r[code];
      if (raw === "") continue;
      rows.push({ ltvBand: band, month, ratePct: RateSchema.parse(Number(raw)) });
    }
  }

  if (rows.length === 0) throw new Error("BoE file has no rates");
  const dataTo = [...months].sort().at(-1)!;
  const bandsInLatest = new Set(rows.filter((r) => r.month === dataTo).map((r) => r.ltvBand));
  const missingBands = Object.values(SERIES_TO_BAND).filter((b) => !bandsInLatest.has(b));
  if (missingBands.length > 0) {
    throw new Error(`Latest month ${dataTo} is missing LTV bands: ${missingBands.join(", ")}`);
  }
  return { rows, dataTo };
}
