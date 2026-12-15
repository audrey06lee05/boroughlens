/**
 * sourcesService.ts
 * Turns source rows into the API's SourceStatus shape, adding a
 * human-readable label and how old each source's data can get before the UI
 * calls it stale (monthly sources vs the yearly population estimates).
 * Raw error text stays server-side.
 */

import type { SourceDbRow } from "./sourcesRepository";

export type SourceId = "crime" | "rent" | "price" | "rates" | "population";

export type SourceStatus = {
  id: SourceId;
  label: string;
  dataTo: string | null;
  publishedAt: string | null;
  lastImportFailedAt: string | null;
  staleAfterDays: number;
};

const LABELS: Record<SourceId, string> = {
  crime: "Crime · Police UK",
  rent: "Rent · ONS",
  price: "House prices · UK HPI",
  rates: "Mortgage rates · BoE",
  population: "Population · ONS",
};

// Days after the end of the data period before it counts as stale. Monthly
// sources: about three months. Population: mid-year estimates (30 June) come out
// about 13 months later, so allow one missed release plus some slack.
const STALE_AFTER_DAYS: Record<SourceId, number> = {
  crime: 90,
  rent: 90,
  price: 90,
  rates: 90,
  population: 800,
};

export function toSourceStatuses(rows: SourceDbRow[]): SourceStatus[] {
  return rows.map((row) => {
    const id = row.id as SourceId;
    return {
      id,
      label: LABELS[id],
      dataTo: row.data_to,
      publishedAt: row.updated,
      lastImportFailedAt: row.last_failed,
      staleAfterDays: STALE_AFTER_DAYS[id],
    };
  });
}
