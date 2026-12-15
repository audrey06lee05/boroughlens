/**
 * populationSource.ts
 * The ONS mid-year population estimates source (published once a year, in
 * summer). Discovery reads the dataset page and picks the newest "Mid-YYYY:
 * local authority boundaries" edition; "mid-YYYY" is the version. Every year
 * in the file's time series is stored, so crime rates can use the matching year.
 */

import type { DataSource } from "../types";
import { fetchWithRetry } from "../fetchWithRetry";
import { parsePopulation, type ParsedPopulation } from "./parsePopulation";

const ONS = "https://www.ons.gov.uk";
const DATASET_PATH = "/peoplepopulationandcommunity/populationandmigration/populationestimates/datasets/estimatesofthepopulationforenglandandwales";
export const DATASET_PAGE = `${ONS}${DATASET_PATH}`;

// e.g. /file?uri=<DATASET_PATH>/mid20252023localauthorityboundaries/mye25tablesew.xlsx
// The first year is the estimate year, the second is the boundaries year.
const FILE_LINK = new RegExp(
  `/file\\?uri=(${DATASET_PATH}/mid(\\d{4})\\d{4}localauthorityboundar[a-z]*/[a-z0-9]+\\.xlsx)`,
  "gi",
);

export function findLatestEdition(html: string): { year: number; url: string } | null {
  let latest: { year: number; url: string } | null = null;
  for (const match of html.matchAll(FILE_LINK)) {
    const year = Number(match[2]);
    if (!latest || year > latest.year) latest = { year, url: `${ONS}/file?uri=${match[1]}` };
  }
  return latest;
}

export function createPopulationSource(): DataSource<ParsedPopulation, Buffer> {
  return {
    id: "population",

    async discover() {
      const html = await (await fetchWithRetry(DATASET_PAGE)).text();
      const edition = findLatestEdition(html);
      if (!edition) throw new Error("Couldn't find a mid-year estimates xlsx link on the ONS dataset page; the page layout may have changed");
      return { version: `mid-${edition.year}`, url: edition.url };
    },

    async download(release) {
      const res = await fetchWithRetry(release.url, { timeoutMs: 120_000 });
      return Buffer.from(await res.arrayBuffer());
    },

    parse(raw, ctx) {
      return parsePopulation(raw, ctx.boroughCodes);
    },

    async write(client, releaseId, parsed) {
      await client.query(
        `INSERT INTO populations (release_id, gss_code, year, population)
         SELECT $1, * FROM unnest($2::text[], $3::smallint[], $4::int[])`,
        [
          releaseId,
          parsed.rows.map((r) => r.gssCode),
          parsed.rows.map((r) => r.year),
          parsed.rows.map((r) => r.population),
        ],
      );
    },
  };
}
