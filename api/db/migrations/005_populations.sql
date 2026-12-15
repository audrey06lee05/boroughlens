-- 005_populations.sql
-- ONS mid-year population estimates: one row per borough per year, per release.
-- population_for() picks the population to divide crime counts by: the latest
-- estimate for that year or earlier from the ACTIVE release, falling back to
-- the Census 2021 figure in areas when no estimate has been imported yet.

ALTER TYPE source_id ADD VALUE IF NOT EXISTS 'population';

CREATE TABLE populations (
  release_id  BIGINT   NOT NULL REFERENCES source_releases (id) ON DELETE CASCADE,
  gss_code    TEXT     NOT NULL REFERENCES areas (gss_code),
  year        SMALLINT NOT NULL CHECK (year BETWEEN 2001 AND 2100),   -- the estimate is for 30 June of this year
  population  INTEGER  NOT NULL CHECK (population > 0),
  PRIMARY KEY (release_id, gss_code, year)
);

-- estimate_year is NULL when the Census 2021 fallback was used.
CREATE FUNCTION population_for(code TEXT, on_date DATE)
RETURNS TABLE (population INTEGER, estimate_year INTEGER)
LANGUAGE sql STABLE
AS $$
  SELECT p.population, p.year::int
  FROM populations p
  JOIN source_releases r ON r.id = p.release_id AND r.status = 'active'
  WHERE p.gss_code = code
    AND p.year <= EXTRACT(YEAR FROM on_date)
  UNION ALL
  SELECT a.population, NULL
  FROM areas a
  WHERE a.gss_code = code
  ORDER BY 2 DESC NULLS LAST
  LIMIT 1
$$;
