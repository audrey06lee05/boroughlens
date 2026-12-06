/**
 * boeSource.ts
 * The Bank of England mortgage-rates data source. Discovery downloads the
 * last two years of rates; the version is the latest month plus a content hash,
 * so a revised file counts as a new release. Rows are bulk-inserted.
 */

import { createHash } from "node:crypto";
import type { DataSource } from "../types";
import { fetchWithRetry } from "../fetchWithRetry";
import { parseBoeRates, SERIES_TO_BAND, type ParsedRates } from "./parseBoe";

const BASE_URL = "https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp";

function formatBoeDate(d: Date): string {
  const month = d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" });
  return `${String(d.getUTCDate()).padStart(2, "0")}/${month}/${d.getUTCFullYear()}`;
}

export function boeUrl(from: Date): string {
  const params = new URLSearchParams({
    "csv.x": "yes",
    Datefrom: formatBoeDate(from),
    Dateto: "now",
    SeriesCodes: Object.keys(SERIES_TO_BAND).join(","),
    CSVF: "TN",
    UsingCodes: "Y",
    VPD: "Y",
    VFD: "N",
  });
  return `${BASE_URL}?${params}`;
}

export function createBoeSource(today: () => Date = () => new Date()): DataSource<ParsedRates> {
  let cached: { url: string; text: string } | null = null;

  return {
    id: "rates",

    async discover() {
      const now = today();
      const from = new Date(Date.UTC(now.getUTCFullYear() - 2, now.getUTCMonth(), 1));
      const url = boeUrl(from);
      const text = await (await fetchWithRetry(url)).text();
      cached = { url, text };
      const { dataTo } = parseBoeRates(text);
      const hash = createHash("sha256").update(text).digest("hex").slice(0, 12);
      return { version: `${dataTo.slice(0, 7)}:${hash}`, url };
    },

    async download(release) {
      if (cached && cached.url === release.url) return cached.text;
      return (await fetchWithRetry(release.url)).text();
    },

    parse(raw) {
      return parseBoeRates(raw);
    },

    async write(client, releaseId, parsed) {
      await client.query(
        `INSERT INTO mortgage_rates (release_id, ltv_band, month, rate_pct)
         SELECT $1, * FROM unnest($2::smallint[], $3::date[], $4::numeric[])`,
        [releaseId, parsed.rows.map((r) => r.ltvBand), parsed.rows.map((r) => r.month), parsed.rows.map((r) => r.ratePct)],
      );
    },
  };
}
