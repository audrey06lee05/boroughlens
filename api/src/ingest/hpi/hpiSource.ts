/**
 * hpiSource.ts
 * The UK House Price Index data source. Discovers the newest monthly
 * "Average prices" file by checking recent months, downloads it, parses it,
 * and bulk-inserts the rows into house_prices.
 */

import type { DataSource, DiscoveredRelease } from "../types";
import { fetchWithRetry, HttpError } from "../fetchWithRetry";
import { parseHpiAveragePrices, type ParsedHpi } from "./parseHpi";

const BASE_URL =
  "https://publicdata.landregistry.gov.uk/market-trend-data/house-price-index-data";
const MONTHS_TO_LOOK_BACK = 4;

function monthsBefore(today: Date, n: number): string {
  const d = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - n, 1),
  );
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function hpiUrl(version: string): string {
  return `${BASE_URL}/Average-prices-${version}.csv`;
}

export function createHpiSource(
  today: () => Date = () => new Date(),
): DataSource<ParsedHpi> {
  return {
    id: "price",

    async discover(): Promise<DiscoveredRelease | null> {
      for (let n = 1; n <= MONTHS_TO_LOOK_BACK; n++) {
        const version = monthsBefore(today(), n);
        const url = hpiUrl(version);
        try {
          await fetchWithRetry(url, { method: "HEAD" });
          return { version, url };
        } catch (err) {
          if (err instanceof HttpError && err.status === 404) continue;
          throw err;
        }
      }
      return null;
    },

    async download(release) {
      const res = await fetchWithRetry(release.url);
      return res.text();
    },

    parse(raw, ctx) {
      return parseHpiAveragePrices(raw, ctx.boroughCodes);
    },

    async write(client, releaseId, parsed) {
      await client.query(
        `INSERT INTO house_prices (release_id, gss_code, month, average_price, annual_change_pct)
         SELECT $1, * FROM unnest($2::text[], $3::date[], $4::numeric[], $5::numeric[])`,
        [
          releaseId,
          parsed.rows.map((r) => r.gssCode),
          parsed.rows.map((r) => r.month),
          parsed.rows.map((r) => r.averagePrice),
          parsed.rows.map((r) => r.annualChangePct),
        ],
      );
    },
  };
}
