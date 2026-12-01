/**
 * App.tsx
 * Root component. Loads the overview, data-source and trend data, keeps
 * track of which boroughs are selected, and renders the picker,
 * freshness boxes, one card per borough and the trend chart.
 */

import { useEffect, useState } from "react";
import type { BoroughOverview } from "./types/overview";
import OverviewCard from "./components/OverviewCard";
import SiteHeader from "./components/SiteHeader";
import BoroughPicker from "./components/BoroughPicker";
import { fetchOverview, fetchSources, fetchTrends } from "./api/client";
import type { SourceStatus } from "./types/sources";
import FreshnessPills from "./components/FreshnessPills";
import type { TrendSeries } from "./types/trends";
import TrendChart from "./components/TrendChart";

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

  useEffect(() => {
    Promise.all([fetchOverview(), fetchSources(), fetchTrends()])
      .then(([overview, sourceList, trendList]) => {
        setData(overview);
        setSources(sourceList);
        setTrends(trendList);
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
          </>
        )}
      </main>
    </>
  );
}
