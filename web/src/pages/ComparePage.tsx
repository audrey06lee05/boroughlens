/**
 * ComparePage.tsx
 * The main page ("/"): borough picker, freshness boxes, overview cards,
 * trend chart, crime breakdown and rent vs buy calculator.
 */

import BoroughPicker from "../components/BoroughPicker";
import FreshnessPills from "../components/FreshnessPills";
import OverviewCard from "../components/OverviewCard";
import TrendChart from "../components/TrendChart";
import CrimeCategories from "../components/CrimeCategories";
import RentBuyCalculator from "../components/RentBuyCalculator";
import type { BoroughOverview } from "../types/overview";
import type { SourceStatus } from "../types/sources";
import type { TrendSeries } from "../types/trends";
import type { CrimeBreakdown } from "../types/crime";
import type { MortgageRate } from "../types/rates";

// Keep in sync with --b0, --b1, --b2 in index.css
const COLOURS = ["#2b5fd9", "#d4570f", "#13866b"];

type Props = {
  data: BoroughOverview[];
  sources: SourceStatus[];
  trends: TrendSeries[];
  crime: CrimeBreakdown[];
  rates: MortgageRate[];
  selected: string[];
  onSelectedChange: (codes: string[]) => void;
};

export default function ComparePage({
  data,
  sources,
  trends,
  crime,
  rates,
  selected,
  onSelectedChange,
}: Props) {
  const shown = selected.flatMap(
    (code) => data.find((b) => b.code === code) ?? [],
  );

  return (
    <>
      <h1>Compare London boroughs</h1>
      <BoroughPicker
        options={data}
        selected={selected}
        colours={COLOURS}
        onChange={onSelectedChange}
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
  );
}
