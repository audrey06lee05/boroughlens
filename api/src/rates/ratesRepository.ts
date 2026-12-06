/**
 * ratesRepository.ts
 * SQL for the rates endpoint: the latest month's mortgage rate for each
 * LTV band, from the ACTIVE rates release.
 */

import type { Db } from "../app";

export type RateDbRow = { ltv_band: number; rate_pct: string; period: string };

export async function getLatestRates(db: Db): Promise<RateDbRow[]> {
  const { rows } = await db.query<RateDbRow>(`
    WITH active_release AS (
      SELECT id FROM source_releases WHERE source = 'rates' AND status = 'active'
    ),
    latest_month AS (
      SELECT max(m.month) AS month
      FROM mortgage_rates m
      JOIN active_release r ON r.id = m.release_id
    )
    SELECT m.ltv_band,
           m.rate_pct::text            AS rate_pct,
           to_char(m.month, 'YYYY-MM') AS period
    FROM mortgage_rates m
    JOIN active_release r ON r.id = m.release_id
    JOIN latest_month l ON l.month = m.month
    ORDER BY m.ltv_band
  `);
  return rows;
}
