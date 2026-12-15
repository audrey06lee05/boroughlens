/**
 * trendsRepository.ts
 * SQL for the trend chart: monthly values per borough from each source's
 * ACTIVE release. Prices and rents: the latest 24 months. Crime: every month
 * in the release (12), as crimes per 1,000 residents per month, each month
 * divided by that year's population (population_for()).
 */

import type { Db } from "../app";

export type TrendDbRow = { gss_code: string; period: string; value: number };

const LATEST_MONTHS = 24;

function monthlySeries(table: "house_prices" | "rents", column: string, source: string): string {
  return `
    WITH active AS (
      SELECT id FROM source_releases WHERE source = '${source}' AND status = 'active'
    ),
    months AS (
      SELECT DISTINCT t.month
      FROM ${table} t JOIN active a ON a.id = t.release_id
      ORDER BY t.month DESC
      LIMIT ${LATEST_MONTHS}
    )
    SELECT t.gss_code, to_char(t.month, 'YYYY-MM') AS period, t.${column}::float8 AS value
    FROM ${table} t
    JOIN active a ON a.id = t.release_id
    JOIN months USING (month)
    ORDER BY t.gss_code, t.month`;
}

const CRIME_SQL = `
  WITH active AS (
    SELECT id FROM source_releases WHERE source = 'crime' AND status = 'active'
  ),
  monthly AS (
    SELECT c.gss_code, c.month, sum(c.crime_count) AS crimes
    FROM crime_counts c
    JOIN active a ON a.id = c.release_id
    GROUP BY c.gss_code, c.month
  )
  SELECT m.gss_code,
         to_char(m.month, 'YYYY-MM') AS period,
         round(m.crimes::numeric / pop.population * 1000, 2)::float8 AS value
  FROM monthly m
  CROSS JOIN LATERAL population_for(m.gss_code, m.month) pop
  ORDER BY m.gss_code, m.month`;

export async function getTrendRows(db: Db) {
  const [price, rent, crime] = await Promise.all([
    db.query<TrendDbRow>(monthlySeries("house_prices", "average_price", "price")),
    db.query<TrendDbRow>(monthlySeries("rents", "average_rent", "rent")),
    db.query<TrendDbRow>(CRIME_SQL),
  ]);
  return { price: price.rows, rent: rent.rows, crime: crime.rows };
}
