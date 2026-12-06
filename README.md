# 🏙️ BoroughLens

![CI](https://github.com/audrey06lee05/boroughlens/actions/workflows/ci.yml/badge.svg)

✨ Compare London boroughs side by side on crime, rent, house prices and a rent-vs-buy estimate, using official UK open data.

Every number on screen comes from a named public source and shows how recent it is. A background ingestion pipeline pulls data from four government sources into PostgreSQL. Each import is all-or-nothing, safe to re-run, and polite to the upstream API. The API only ever reads from Postgres, so a slow or broken government website never slows down or breaks the site.

Built as a backend-focused project: a React + TypeScript frontend, a Node.js + Express + TypeScript API, and PostgreSQL, organised as an npm workspaces monorepo. The data layer is raw SQL with no ORM.

<!-- Add a screenshot here: drag an image into this file while editing on GitHub -->

## 🗣️ Languages & Technologies

- React 19 + TypeScript (Vite, React Router, Recharts)
- Node.js, Express 5 and TypeScript
- PostgreSQL 17 in Docker
- `pg` (raw SQL, no ORM)
- Zod for validation at every boundary
- exceljs (streaming Excel parsing) and polygon-clipping (geometry)
- Vitest for unit tests
- GitHub Actions for CI, with a real Postgres service

## ⚜️ Key Features

- **Compare boroughs at a glance**: pick from all 32 London boroughs and see crime, rent and house prices side by side
- **Trend charts**: 24 months of house prices and rents, 12 months of crime
- **Crime by category**: per 1,000 residents, grouped into 7 categories
- **Rent-vs-buy calculator**: starts from the borough's real average rent and house price, and the Bank of England mortgage rate for your loan-to-value band, with stamp duty and first-time buyer relief
- **Data status page**: shows when each source was last imported and whether the last import failed
- **Freshness on every figure**: each number shows the month its data is from
- **No "liveability score"**: a single score hides arbitrary weightings, so the app shows cited figures and leaves the judgement to the user

## 📡 Data Sources

| Data | Source | Updates | How it's fetched |
|---|---|---|---|
| House prices | HM Land Registry UK House Price Index | Monthly | CSV; URL built from the month |
| Private rents | ONS Price Index of Private Rents | Monthly | ~18 MB Excel workbook, found by reading the dataset page |
| Mortgage rates | Bank of England quoted 2-year fixed rates (60–95% LTV) | Monthly | CSV export from the BoE database |
| Street crime | Police UK API | Monthly | ~400 rate-limited polygon queries per import |
| Population | ONS Census 2021 (TS001) | Static | Seed file in the repo |
| Borough boundaries | ONS Local Authority Districts (Dec 2025) | Static | GeoJSON seed file in the repo |

## 🗄️ Schema Design

- **areas**: one row per borough, keyed by its ONS code (`E09…`, enforced with a `CHECK`), with its Census 2021 population.
- **source_releases**: one row per import attempt, with `source`, `source_version` and a `status` of `pending`, `active`, `superseded` or `failed` (plus the error message if it failed). `UNIQUE (source, source_version)` makes re-imports do nothing, and a partial unique index allows **at most one active release per source**.
- **house_prices**, **rents**, **mortgage_rates**, **crime_counts**: the data itself. Every row belongs to a release via `release_id` (`ON DELETE CASCADE`), so a whole import is swapped in or out at once.
- Money is `NUMERIC`, not float. Months are stored as the first of the month, enforced with a `CHECK`.
- Migrations are plain numbered SQL files. Each runs in a transaction and is recorded in `schema_migrations`.

<img width="917" alt="BoroughLens schema diagram" src="docs/schema.png" />

## 🏗️ Architecture

<img width="917" alt="BoroughLens architecture diagram" src="docs/architecture.png" />

| Folder / Module | Responsibility |
|---|---|
| `web/` | React frontend: compare page, data status page, charts and calculator |
| `shared/` | Pure calculator maths (mortgage, stamp duty, LTV, rent vs buy) |
| `api/db/migrations/` | Numbered SQL migrations |
| `api/src/db/` | Connection pool, migration runner, borough seeding |
| `api/src/ingest/runIngestion.ts` | Runs one import: lock, create the pending release, write in one transaction, activate |
| `api/src/ingest/fetchWithRetry.ts` | Timeouts, retries with backoff and jitter, `Retry-After` support |
| `api/src/ingest/{hpi,ons,boe,police}/` | One adapter per source: find the latest version, download it, parse it |
| `api/src/{overview,crime,trends,rates,sources}/` | One folder per endpoint, each split into routes → service → repository |
| `api/src/app.ts` | Builds the Express app with the database passed in, so tests can use a fake |

### Architecture Decisions

- **Imports are all-or-nothing (the release pattern)**: every import creates a `pending` release and writes its rows against it, then in one transaction marks the old release `superseded` and the new one `active`. The API only reads `active` rows, so users see the old data or the new data, never a mix. If anything fails, the release is marked `failed` with the reason and the previous data keeps serving.
- **Network work happens outside the transaction**: downloading and parsing finish before the transaction starts, so a database transaction is never held open while waiting on a slow website.
- **Idempotent and safe to re-run**: `UNIQUE (source, source_version)` means importing a version you already have does nothing. Each source picks a version key that identifies exactly one release: the month (HPI, Police UK), the ONS edition (e.g. `18november2026`), or a hash of the file contents (Bank of England, so revised figures become a new release).
- **Advisory locks stop overlapping runs**: each source takes a Postgres advisory lock. While holding it, any leftover `pending` release must be from a crashed run, so it's safely reset and retried.
- **Polite, reliable HTTP**: retries use exponential backoff with jitter, and only for network errors, 5xx and 429. A 404 fails straight away. Every request has a timeout, and the server's `Retry-After` header is honoured.
- **Police UK rate limiting**: a token-bucket limiter sits inside the retry loop, so every attempt, retries included, takes a token. Up to 6 requests run at once, which hides the ~2s response time without going over the rate limit.
- **503 means "too many crimes", so split instead of retrying**: Police UK returns 503 when an area has more than 10,000 crimes. The polygon is split into four and each part fetched, recursively, with a depth limit. Crimes are de-duplicated by `persistent_id`, falling back to `id` for anti-social behaviour, which has none.
- **Validate at every boundary**: parsers find columns by name, validate every row with Zod, and check the whole file (e.g. every borough present, no duplicates). The database repeats the important rules with `CHECK`, `UNIQUE` and foreign keys, and the frontend validates every API response with Zod.
- **Missing data is `null`, never `0`**: a borough-month with zero crimes is treated as missing upstream data and fails the import, rather than showing a wrong "0 crimes".
- **Streaming the ONS workbook**: the ~18 MB Excel file is read row by row, using ~250 MB of memory instead of ~975 MB loading it whole.
- **The API never calls government websites**: it only reads Postgres. Responses are cached for 5 minutes (`Cache-Control`), the health check returns 503 when the database is down, the server shuts down cleanly on `SIGTERM`, and errors never leak internal details to the client.

## 🔌 API Endpoints

| Method | Endpoint | Returns |
|---|---|---|
| GET | `/api/health` | Server + database health check (503 if the database is down) |
| GET | `/api/overview` | Latest crime, rent and house price figures for every borough, with population |
| GET | `/api/crime` | Each borough's crime over the last 12 months, by category |
| GET | `/api/trends` | Monthly series for crime, rent and house prices, per borough |
| GET | `/api/rates` | Latest Bank of England 2-year fixed rate for each LTV band |
| GET | `/api/sources` | Each data source's active version, data month and last import status |

## 🌐 Live Demo

Not currently deployed. See **Running Locally** below.

## 🔧 Running Locally (for Development)

Requires Node 20+ and Docker Desktop.

1. Clone the repository:
   ```bash
   git clone https://github.com/audrey06lee05/boroughlens.git
   cd boroughlens
   ```
2. Install dependencies and create the `.env` file:
   ```bash
   npm install
   cp .env.example .env
   ```
3. Start Postgres (runs on `localhost:5433`):
   ```bash
   docker compose up -d
   ```
4. Create the tables and seed the 32 boroughs:
   ```bash
   npm run migrate --workspace api
   npm run seed --workspace api
   ```
5. Import the data:
   ```bash
   npm run ingest --workspace api -- price    # UK HPI
   npm run ingest --workspace api -- rates    # Bank of England
   npm run ingest --workspace api -- rent     # ONS (downloads ~18 MB)
   npm run ingest --workspace api -- crime    # Police UK (a few minutes, rate-limited)
   ```
6. Start the API:
   ```bash
   npm run dev:api
   ```
   Runs on `http://localhost:3001`
7. In a separate terminal, start the frontend:
   ```bash
   npm run dev:web
   ```
   Opens on `http://localhost:5173`

## ✅ Quality Checks

Run all unit tests (shared + api):
```bash
npm test
```
Run the frontend linter:
```bash
npm run lint
```
Create a production build of the frontend:
```bash
npm run build --workspace web
```

Parsers are tested against small extracts of the real files (`api/test/fixtures/`) plus tiny inline files for each edge case. Network code is tested with a fake `fetch` and a fake clock, so the tests need no internet and run in under a second.

CI runs on every push: lint, type-check, build, all unit tests, migrations and seeding **twice** (to prove they're idempotent), then it starts the API against a real Postgres and checks the health, overview and sources endpoints.

## 📌 How to Use

#### 🏘️ Pick Boroughs
Add boroughs with the picker at the top, and remove one with its ✕. Every section of the page updates to compare them.
#### 📊 Compare the Overview
Each borough's card shows crimes per 1,000 residents, average monthly rent and average house price, with the month each figure is from.
#### 📈 View Trends
The **Trends** chart shows month-by-month changes. Switch between **Crime per 1,000**, **Average rent** and **House prices** with the tabs.
#### 🚨 Crime by Category
**Crime by category** breaks each borough's total into 7 groups, per 1,000 residents.
#### 🏠 Rent vs Buy
Pick a borough and the calculator fills in its average house price, average rent and the Bank of England rate for your deposit. Adjust the property price, deposit, term, how many years to compare over and rent growth, or tick **Override the BoE rate** to enter your own. Tick **First-time buyer** to apply stamp duty relief.
#### 🩺 Data Status
The **Data status** page shows each source's current version, the month its data covers, and whether the last import succeeded.

## ⚠️ Limitations

- Crime locations are approximate (Police UK anonymises them) and only cover reported street crime.
- Per-1,000 rates use Census 2021 populations. Central boroughs like Westminster have far more visitors than residents, which inflates their per-resident crime rates.
- Rents and prices are borough averages, not individual properties.
- The rent-vs-buy estimate ignores house-price growth and investment returns on the deposit. It is not financial advice.
- Crime history is 12 months. 24 would roughly double the Police UK import time.
- A failure near the end of the ~400-request crime import starts over on the next run. This is a deliberate trade-off: simpler than saving progress part-way.

## 🚀 What I'd Do Next

- Schedule ingestion (a cron job or Kubernetes CronJob) and alert when a source goes stale
- Put the selected boroughs in the URL so comparisons can be shared
- Store 24 months of crime to show year-on-year change
- Clean up old superseded releases after a set time
- Deploy (API + Postgres, static frontend)
