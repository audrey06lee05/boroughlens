/**
 * overviewRepository.ts
 * SQL for the overview endpoint: every borough with its latest house price,
 * latest rent and last-12-months crime total, each from that source's ACTIVE
 * release (nulls if none yet), and the population used for its crime rate:
 * population_for() picks the ONS estimate for the crime data's year, or the
 * Census 2021 figure if no estimate has been imported (population_year null).
 */

import type { Db } from "../app";

export type OverviewDbRow = {
  gss_code: string;
  name: string;
  population: number;
  population_year: number | null;
  price_month: string | null;
  average_price: string | null;
  price_change_pct: string | null;
  price_published: string | null;
  rent_month: string | null;
  average_rent: number | null;
  rent_change_pct: string | null;
  rent_published: string | null;
  crimes_12m: number | null;
  crime_month: string | null;
  crime_published: string | null;
};

export async function getOverviewRows(db: Db): Promise<OverviewDbRow[]> {
  const { rows } = await db.query<OverviewDbRow>(`
    WITH active AS (
      SELECT source, id, COALESCE(published_at, finished_at::date) AS published
      FROM source_releases
      WHERE status = 'active' AND source IN ('price', 'rent', 'crime')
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
    ),
    crime_totals AS (
      SELECT c.gss_code, sum(c.crime_count)::int AS crimes_12m, max(c.month) AS month
      FROM crime_counts c
      JOIN active a ON a.id = c.release_id AND a.source = 'crime'
      GROUP BY c.gss_code
    )
    SELECT ar.gss_code,
           ar.name,
           pop.population,
           pop.estimate_year                  AS population_year,
           to_char(p.month, 'YYYY-MM')        AS price_month,
           p.average_price::text              AS average_price,
           p.annual_change_pct::text          AS price_change_pct,
           to_char((SELECT published FROM active WHERE source = 'price'), 'YYYY-MM-DD') AS price_published,
           to_char(r.month, 'YYYY-MM')        AS rent_month,
           r.average_rent,
           r.annual_change_pct::text          AS rent_change_pct,
           to_char((SELECT published FROM active WHERE source = 'rent'), 'YYYY-MM-DD')  AS rent_published,
           c.crimes_12m,
           to_char(c.month, 'YYYY-MM')        AS crime_month,
           to_char((SELECT published FROM active WHERE source = 'crime'), 'YYYY-MM-DD') AS crime_published
    FROM areas ar
    LEFT JOIN latest_price p USING (gss_code)
    LEFT JOIN latest_rent r USING (gss_code)
    LEFT JOIN crime_totals c USING (gss_code)
    CROSS JOIN LATERAL population_for(ar.gss_code, COALESCE(c.month, current_date)) pop
    ORDER BY ar.name
  `);
  return rows;
}
