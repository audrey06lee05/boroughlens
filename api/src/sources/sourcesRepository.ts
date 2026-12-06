/**
 * sourcesRepository.ts
 * SQL for the data-status endpoint: for every source, its active release
 * (if any) and the most recent failed import that happened after it.
 */

import type { Db } from "../app";

export type SourceDbRow = {
  id: string;
  data_to: string | null;
  updated: string | null;
  last_failed: string | null;
  last_error: string | null;
};

export async function getSourceRows(db: Db): Promise<SourceDbRow[]> {
  const { rows } = await db.query<SourceDbRow>(`
    SELECT s.source::text                                               AS id,
           to_char(a.data_to, 'YYYY-MM')                                AS data_to,
           to_char(COALESCE(a.published_at, a.finished_at::date), 'YYYY-MM-DD') AS updated,
           to_char(f.finished_at, 'YYYY-MM-DD')                         AS last_failed,
           f.error                                                      AS last_error
    FROM unnest(enum_range(NULL::source_id)) AS s(source)
    LEFT JOIN source_releases a
           ON a.source = s.source AND a.status = 'active'
    LEFT JOIN LATERAL (
      SELECT r.finished_at, r.error
      FROM source_releases r
      WHERE r.source = s.source
        AND r.status = 'failed'
        AND (a.finished_at IS NULL OR r.finished_at > a.finished_at)
      ORDER BY r.finished_at DESC
      LIMIT 1
    ) f ON true
    ORDER BY s.source
  `);
  return rows;
}
