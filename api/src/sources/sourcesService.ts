/**
 * sourcesService.ts
 * Turns source rows into the API's SourceStatus shape, adding a
 * human-readable label for each source. Raw error text stays server-side.
 */

import type { SourceDbRow } from "./sourcesRepository";

export type SourceId = "crime" | "rent" | "price" | "rates";

export type SourceStatus = {
  id: SourceId;
  label: string;
  dataTo: string | null;
  publishedAt: string | null;
  lastImportFailedAt: string | null;
};

const LABELS: Record<SourceId, string> = {
  crime: "Crime · Police UK",
  rent: "Rent · ONS",
  price: "House prices · UK HPI",
  rates: "Mortgage rates · BoE",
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
    };
  });
}
