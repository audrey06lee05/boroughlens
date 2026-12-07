/**
 * TrendChart.tsx
 * "Trends" section: a line chart of the selected boroughs over the last
 * 24 months, with tabs to switch between crime, rent and house prices.
 */

import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BoroughOverview } from "../types/overview";
import type { MetricId, TrendSeries } from "../types/trends";
import { formatGBP, formatPeriod } from "../utils/format";
import "./TrendChart.css";

type Props = {
  boroughs: BoroughOverview[];
  series: TrendSeries[];
  colours: string[];
};

const TABS: { id: MetricId; label: string }[] = [
  { id: "crime", label: "Crime per 1,000" },
  { id: "rent", label: "Average rent" },
  { id: "price", label: "House prices" },
];

function formatValue(metric: MetricId, value: number): string {
  return metric === "crime" ? value.toFixed(1) : formatGBP(value);
}

function formatAxis(metric: MetricId, value: number): string {
  if (metric === "crime") return value.toFixed(0);
  return value >= 100_000
    ? `£${Math.round(value / 1000)}k`
    : `£${(value / 1000).toFixed(1)}k`;
}

export default function TrendChart({ boroughs, series, colours }: Props) {
  const [metric, setMetric] = useState<MetricId>("crime");

  const lines = boroughs.flatMap(
    (b) => series.find((s) => s.code === b.code && s.metric === metric) ?? [],
  );

  const rows = (lines[0]?.points ?? []).map((point, i) => {
    const row: Record<string, string | number> = {
      period: formatPeriod(point.period),
    };
    for (const line of lines) row[line.code] = line.points[i].value;
    return row;
  });

  return (
    <section className="panel">
      <h2>Trends</h2>
      <p className="section-sub">
        Last {rows.length} months{metric === "crime" ? " (crimes per 1,000 residents each month)" : ""}. Hover over or tap the chart to see values.
      </p>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={metric === t.id}
            className={metric === t.id ? "active" : ""}
            onClick={() => setMetric(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={rows}>
          <CartesianGrid stroke="#ebe9e3" vertical={false} />
          <XAxis dataKey="period" tick={{ fontSize: 11 }} interval={5} />
          <YAxis
            tick={{ fontSize: 11 }}
            tickFormatter={(v: number) => formatAxis(metric, v)}
            domain={["auto", "auto"]}
            width={56}
          />
          <Tooltip formatter={(v) => formatValue(metric, Number(v))} />
          <Legend />
          {boroughs.map((b, i) => (
            <Line
              key={b.code}
              dataKey={b.code}
              name={b.name}
              stroke={colours[i]}
              strokeWidth={2.5}
              dot={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </section>
  );
}
