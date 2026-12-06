/**
 * App.tsx
 * Root component. Loads the overview, data-source, trend and crime data,
 * keeps track of which boroughs are selected, and renders the picker,
 * freshness boxes, one card per borough, the trend chart and the crime breakdown.
 */

import { useEffect, useState } from "react";
import type { BoroughOverview } from "./types/overview";
import OverviewCard from "./components/OverviewCard";
import SiteHeader from "./components/SiteHeader";
import BoroughPicker from "./components/BoroughPicker";
import {
  fetchOverview,
  fetchSources,
  fetchTrends,
  fetchCrime,
  fetchRates,
} from "./api/client";
import type { SourceStatus } from "./types/sources";
import FreshnessPills from "./components/FreshnessPills";
import type { TrendSeries } from "./types/trends";
import TrendChart from "./components/TrendChart";
import type { CrimeBreakdown } from "./types/crime";
import CrimeCategories from "./components/CrimeCategories";
import RentBuyCalculator from "./components/RentBuyCalculator";
import SiteFooter from "./components/SiteFooter";
import type { MortgageRate } from "./types/rates";

// Keep in sync with --b0, --b1, --b2 in index.css
const COLOURS = ["#2b5fd9", "#d4570f", "#13866b"];

export default function App() {
  const [data, setData] = useState<BoroughOverview[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selected, setSelected] = useState<string[]>([
    "E09000012",
    "E09000007",
  ]); // ← start with Hackney + Camden
  const shown = selected.flatMap(
    (code) => data.find((b) => b.code === code) ?? [],
  );
  const [sources, setSources] = useState<SourceStatus[]>([]);
  const [trends, setTrends] = useState<TrendSeries[]>([]);
  const [crime, setCrime] = useState<CrimeBreakdown[]>([]);
  const [rates, setRates] = useState<MortgageRate[]>([]);

  useEffect(() => {
    Promise.all([
      fetchOverview(),
      fetchSources(),
      fetchTrends(),
      fetchCrime(),
      fetchRates(),
    ])
      .then(([overview, sourceList, trendList, crimeList, rateList]) => {
        setData(overview);
        setSources(sourceList);
        setTrends(trendList);
        setCrime(crimeList);
        setRates(rateList);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <>
      <SiteHeader />
      <main>
        {isLoading && <p>Loading…</p>}
        {error && <p>Error: {error}</p>}
        {!isLoading && !error && (
          <>
            <h1>Compare London boroughs</h1>
            <BoroughPicker
              options={data}
              selected={selected}
              colours={COLOURS}
              onChange={setSelected}
            />
            <FreshnessPills sources={sources} />
            <h2>At a glance</h2>
            <div className="card-grid">
              {shown.map((b, i) => (
                <OverviewCard key={b.code} borough={b} colour={COLOURS[i]} />
              ))}
            </div>
            <TrendChart boroughs={shown} series={trends} colours={COLOURS} />
            <CrimeCategories boroughs={shown} crime={crime} colours={COLOURS} />
            <RentBuyCalculator
              boroughs={data}
              defaultCode={selected[0]}
              rates={rates}
            />
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
