-- 002_mortgage_rates.sql
-- Bank of England quoted 2-year fixed mortgage rates, one row per LTV band per month.
-- Months are stored as the 1st (the BoE publishes end-of-month dates).

CREATE TABLE mortgage_rates (
  release_id  BIGINT NOT NULL REFERENCES source_releases (id) ON DELETE CASCADE,
  ltv_band    SMALLINT NOT NULL CHECK (ltv_band IN (60, 75, 85, 90, 95)),
  month       DATE NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
  rate_pct    NUMERIC(5, 2) NOT NULL CHECK (rate_pct >= 0 AND rate_pct < 30),
  PRIMARY KEY (release_id, ltv_band, month)
);
