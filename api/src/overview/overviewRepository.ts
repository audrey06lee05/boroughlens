/**
 * overviewRepository.ts
 * SQL for the overview endpoint: every borough with its latest house price
 * and latest rent, each from that source's ACTIVE release (nulls if none yet).
 */

import type { Db } from "../app";

export type OverviewDbRow = {
  gss_code: string;
  name: string;
  population: number;
  price_month: string | null;
  average_price: string | null;
  price_change_pct: string | null;
  price_published: string | null;
  rent_month: string | null;
  average_rent: number | null;
  rent_change_pct: string | null;
  rent_published: string | null;
};

export async function getOverviewRows(db: Db): Promise<OverviewDbRow[]> {
  const { rows } = await db.query<OverviewDbRow>(`
    WITH active AS (
      SELECT source, id, COALESCE(published_at, finished_at::date) AS published
      FROM source_releases
      WHERE status = 'active' AND source IN ('price', 'rent')
    ),
    latest_price AS (
      SELECT DISTINCT ON (h.gss_code) h.gss_code, h.month, h.average_price, h.annual_change_pct
      FROM house_prices h
      JOIN active a ON a.id = h.release_id AND a.source = 'price'
      ORDER BY h.gss_code, h.month DESC
    ),
    latest_rent AS (
      SELECT DISTINCT ON (r.gss_code) r.gss_code, r.month, r.average_rent, r.annual_change_pct
      FROM rents r
      JOIN active a ON a.id = r.release_id AND a.source = 'rent'
      ORDER BY r.gss_code, r.month DESC
    )
    SELECT ar.gss_code,
           ar.name,
           ar.population,
           to_char(p.month, 'YYYY-MM')        AS price_month,
           p.average_price::text              AS average_price,
           p.annual_change_pct::text          AS price_change_pct,
           to_char((SELECT published FROM active WHERE source = 'price'), 'YYYY-MM-DD') AS price_published,
           to_char(r.month, 'YYYY-MM')        AS rent_month,
           r.average_rent,
           r.annual_change_pct::text          AS rent_change_pct,
           to_char((SELECT published FROM active WHERE source = 'rent'), 'YYYY-MM-DD')  AS rent_published
    FROM areas ar
    LEFT JOIN latest_price p USING (gss_code)
    LEFT JOIN latest_rent r USING (gss_code)
    ORDER BY ar.name
  `);
  return rows;
}
