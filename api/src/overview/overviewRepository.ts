/**
 * overviewRepository.ts
 * SQL for the overview endpoint: every borough with its latest house price
 * from the ACTIVE price release (or nulls if there's no data yet).
 */

import type { Db } from "../app";

export type OverviewDbRow = {
  gss_code: string;
  name: string;
  population: number;
  price_month: string | null;
  average_price: string | null;
  annual_change_pct: string | null;
  price_published: string | null;
};

export async function getOverviewRows(db: Db): Promise<OverviewDbRow[]> {
  const { rows } = await db.query<OverviewDbRow>(`
    WITH active_release AS (
      SELECT id, COALESCE(published_at, finished_at::date) AS published
      FROM source_releases
      WHERE source = 'price' AND status = 'active'
    ),
    latest_price AS (
      SELECT DISTINCT ON (h.gss_code)
             h.gss_code, h.month, h.average_price, h.annual_change_pct
      FROM house_prices h
      JOIN active_release r ON r.id = h.release_id
      ORDER BY h.gss_code, h.month DESC
    )
    SELECT a.gss_code,
           a.name,
           a.population,
           to_char(p.month, 'YYYY-MM')                         AS price_month,
           p.average_price::text                               AS average_price,
           p.annual_change_pct::text                           AS annual_change_pct,
           to_char((SELECT published FROM active_release), 'YYYY-MM-DD') AS price_published
    FROM areas a
    LEFT JOIN latest_price p USING (gss_code)
    ORDER BY a.name
  `);
  return rows;
}
