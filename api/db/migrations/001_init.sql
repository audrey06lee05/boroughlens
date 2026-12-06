-- 001_init.sql
-- Initial schema: boroughs, the import-release tracker, and UK HPI house prices.
-- Each data source's rows belong to a release; the API only reads the active one.

CREATE TABLE areas (
  gss_code    TEXT PRIMARY KEY CHECK (gss_code ~ '^E09[0-9]{6}$'),   -- London borough codes: E09 + 6 digits
  name        TEXT NOT NULL UNIQUE,
  population  INTEGER NOT NULL CHECK (population > 0)                -- ONS Census 2021, TS001
);

CREATE TYPE source_id AS ENUM ('crime', 'rent', 'price', 'rates');
CREATE TYPE release_status AS ENUM ('pending', 'active', 'failed', 'superseded');

CREATE TABLE source_releases (
  id              BIGSERIAL PRIMARY KEY,
  source          source_id NOT NULL,
  source_version  TEXT NOT NULL,                       
  data_to         DATE,                                
  published_at    DATE,                               
  status          release_status NOT NULL DEFAULT 'pending',
  error           TEXT,                                
  started_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at     TIMESTAMPTZ,
  UNIQUE (source, source_version)                     
);

CREATE UNIQUE INDEX one_active_release_per_source
  ON source_releases (source)
  WHERE status = 'active';                            

CREATE TABLE house_prices (
  release_id         BIGINT NOT NULL REFERENCES source_releases (id) ON DELETE CASCADE,
  gss_code           TEXT NOT NULL REFERENCES areas (gss_code),
  month              DATE NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),  
  average_price      NUMERIC(12, 2) NOT NULL CHECK (average_price > 0),
  annual_change_pct  NUMERIC(6, 2),                                     
  PRIMARY KEY (release_id, gss_code, month)           
);