/**
 * crimeRepository.ts
 * SQL for the crime breakdown endpoint: total crimes per borough and Police UK
 * category over the ACTIVE crime release's 12 months, plus that period.
 */

import type { Db } from "../app";

export type CrimeDbRow = {
  gss_code: string;
  population: number;
  category: string;
  crimes: number;
  period_from: string;
  period_to: string;
};

export async function getCrimeRows(db: Db): Promise<CrimeDbRow[]> {
  const { rows } = await db.query<CrimeDbRow>(`
    WITH active AS (
      SELECT id FROM source_releases WHERE source = 'crime' AND status = 'active'
    ),
    period AS (
      SELECT to_char(min(c.month), 'YYYY-MM') AS period_from,
             to_char(max(c.month), 'YYYY-MM') AS period_to
      FROM crime_counts c
      JOIN active r ON r.id = c.release_id
    )
    SELECT c.gss_code, ar.population, c.category, sum(c.crime_count)::int AS crimes,
           p.period_from, p.period_to
    FROM crime_counts c
    JOIN active r ON r.id = c.release_id
    JOIN areas ar USING (gss_code)
    CROSS JOIN period p
    GROUP BY c.gss_code, ar.population, c.category, p.period_from, p.period_to
    ORDER BY c.gss_code
  `);
  return rows;
}
