/**
 * onsSource.ts
 * The ONS private rents data source. The download URL changes every edition,
 * so discovery reads the dataset page and finds the latest xlsx link; the
 * edition (e.g. 18november2026) is the version. Rows are bulk-inserted.
 */

import type { DataSource } from "../types";
import { fetchWithRetry } from "../fetchWithRetry";
import { parseOnsRents, type ParsedRents } from "./parseOnsRents";

const ONS = "https://www.ons.gov.uk";
export const DATASET_PAGE = `${ONS}/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics`;

const FILE_LINK =
  /\/file\?uri=(\/economy\/inflationandpriceindices\/datasets\/priceindexofprivaterentsukmonthlypricestatistics\/([a-z0-9]+)\/[a-z0-9]+\.xlsx)/gi;
const DATED_EDITION = /^\d{1,2}[a-z]+\d{4}$/;

export function findLatestFile(html: string): { edition: string; url: string } | null {
  for (const match of html.matchAll(FILE_LINK)) {
    const edition = match[2].toLowerCase();
    if (!DATED_EDITION.test(edition)) continue;
    return { edition, url: `${ONS}/file?uri=${match[1]}` };
  }
  return null;
}

export function createOnsRentsSource(): DataSource<ParsedRents, Buffer> {
  return {
    id: "rent",

    async discover() {
      const html = await (await fetchWithRetry(DATASET_PAGE)).text();
      const file = findLatestFile(html);
      if (!file) throw new Error("Couldn't find the xlsx link on the ONS dataset page; the page layout may have changed");
      return { version: file.edition, url: file.url };
    },

    async download(release) {
      const res = await fetchWithRetry(release.url, { timeoutMs: 120_000 });
      return Buffer.from(await res.arrayBuffer());
    },

    parse(raw, ctx) {
      return parseOnsRents(raw, ctx.boroughCodes);
    },

    async write(client, releaseId, parsed) {
      await client.query(
        `INSERT INTO rents (release_id, gss_code, month, average_rent, annual_change_pct)
         SELECT $1, * FROM unnest($2::text[], $3::date[], $4::int[], $5::numeric[])`,
        [
          releaseId,
          parsed.rows.map((r) => r.gssCode),
          parsed.rows.map((r) => r.month),
          parsed.rows.map((r) => r.averageRent),
          parsed.rows.map((r) => r.annualChangePct),
        ],
      );
    },
  };
}
