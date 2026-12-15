/**
 * CrimeCategories.tsx
 * "Crime by category" section: horizontal grouped bars showing crimes
 * per 1,000 residents in each category, one bar per selected borough.
 */

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BoroughOverview } from "../types/overview";
import type { CrimeBreakdown } from "../types/crime";
import { formatPeriod } from "../utils/format";

type Props = {
  boroughs: BoroughOverview[];
  crime: CrimeBreakdown[];
  colours: string[];
};

export default function CrimeCategories({ boroughs, crime, colours }: Props) {
  const chosen = boroughs.flatMap(
    (b) => crime.find((c) => c.code === b.code) ?? [],
  );

  const rows = (chosen[0]?.categories ?? []).map((cat, i) => {
    const row: Record<string, string | number> = { category: cat.category };
    for (const c of chosen) row[c.code] = c.categories[i].per1000;
    return row;
  });

  const first = chosen[0];
  const chartHeight = rows.length * boroughs.length * 16 + 80;

  return (
    <section className="panel">
      <h2>Crime by category</h2>
      <p className="section-sub">
        Reported street crime per 1,000 residents, last 12 months.
      </p>

      <ResponsiveContainer width="100%" height={chartHeight}>
        <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 24 }}>
          <CartesianGrid stroke="#ebe9e3" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11 }} />
          <YAxis
            type="category"
            dataKey="category"
            width={170}
            tick={{ fontSize: 12 }}
          />
          <Tooltip formatter={(v) => Number(v).toFixed(1)} />
          <Legend />
          {boroughs.map((b, i) => (
            <Bar
              key={b.code}
              dataKey={b.code}
              name={b.name}
              fill={colours[i]}
              radius={[0, 3, 3, 0]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>

      {first && (
        <p className="chart-caption">
          Source: Police UK street-level crime, {formatPeriod(first.periodFrom)}{" "}
          to {formatPeriod(first.periodTo)}. Population: ONS mid-year estimates.
          Central boroughs have far more visitors than residents, which inflates
          their per-resident rates.
        </p>
      )}
    </section>
  );
}
