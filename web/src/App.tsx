/**
 * App.tsx
 * Root component. Waits for the API to be awake, loads all data once, keeps
 * the selected boroughs, and renders the header, the page for the current URL,
 * and the footer.
 */

import { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import {
  fetchCrime,
  fetchOverview,
  fetchRates,
  fetchSources,
  fetchTrends,
  waitForApi,
} from "./api/client";
import SiteHeader from "./components/SiteHeader";
import SiteFooter from "./components/SiteFooter";
import ComparePage from "./pages/ComparePage";
import DataStatusPage from "./pages/DataStatusPage";
import NotFoundPage from "./pages/NotFoundPage";
import type { BoroughOverview } from "./types/overview";
import type { SourceStatus } from "./types/sources";
import type { TrendSeries } from "./types/trends";
import type { CrimeBreakdown } from "./types/crime";
import type { MortgageRate } from "./types/rates";

export default function App() {
  const [data, setData] = useState<BoroughOverview[]>([]);
  const [sources, setSources] = useState<SourceStatus[]>([]);
  const [trends, setTrends] = useState<TrendSeries[]>([]);
  const [crime, setCrime] = useState<CrimeBreakdown[]>([]);
  const [rates, setRates] = useState<MortgageRate[]>([]);
  const [selected, setSelected] = useState<string[]>([
    "E09000012",
    "E09000007",
  ]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const slowTimer = setTimeout(() => setIsSlow(true), 3000);
    waitForApi()
      .then(() =>
        Promise.all([
          fetchOverview(),
          fetchSources(),
          fetchTrends(),
          fetchCrime(),
          fetchRates(),
        ]),
      )
      .then(([overview, sourceList, trendList, crimeList, rateList]) => {
        setData(overview);
        setSources(sourceList);
        setTrends(trendList);
        setCrime(crimeList);
        setRates(rateList);
      })
      .catch((e) => setError(String(e)))
      .finally(() => {
        clearTimeout(slowTimer);
        setIsLoading(false);
      });
    return () => clearTimeout(slowTimer);
  }, []);

  return (
    <>
      <SiteHeader />
      <main>
        {isLoading && (
          <p>
            {isSlow
              ? "Waking up the server… this can take up to a minute on the free hosting plan."
              : "Loading…"}
          </p>
        )}
        {error && <p>Error: {error}</p>}
        {!isLoading && !error && (
          <Routes>
            <Route
              path="/"
              element={
                <ComparePage
                  data={data}
                  sources={sources}
                  trends={trends}
                  crime={crime}
                  rates={rates}
                  selected={selected}
                  onSelectedChange={setSelected}
                />
              }
            />
            <Route
              path="/status"
              element={<DataStatusPage sources={sources} />}
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
