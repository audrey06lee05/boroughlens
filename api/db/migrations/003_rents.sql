-- 003_rents.sql
-- ONS Price Index of Private Rents: average monthly private rent per borough per month.

CREATE TABLE rents (
  release_id         BIGINT NOT NULL REFERENCES source_releases (id) ON DELETE CASCADE,
  gss_code           TEXT NOT NULL REFERENCES areas (gss_code),
  month              DATE NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
  average_rent       INTEGER NOT NULL CHECK (average_rent > 0),
  annual_change_pct  NUMERIC(9, 6),
  PRIMARY KEY (release_id, gss_code, month)
);
