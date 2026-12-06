-- 004_crime_counts.sql
-- Police UK street-level crime, stored as counts per borough, month and category
-- (not individual crimes: we only ever need totals, and counts are tiny).

CREATE TABLE crime_counts (
  release_id   BIGINT NOT NULL REFERENCES source_releases (id) ON DELETE CASCADE,
  gss_code     TEXT NOT NULL REFERENCES areas (gss_code),
  month        DATE NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
  category     TEXT NOT NULL,
  crime_count  INTEGER NOT NULL CHECK (crime_count >= 0),
  PRIMARY KEY (release_id, gss_code, month, category)
);
