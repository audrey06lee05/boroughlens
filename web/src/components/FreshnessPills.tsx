/**
 * FreshnessPills.tsx
 * "Data freshness" section: one box per data source showing how
 * recent its data is, and a warning if it's stale or the last import failed.
 */

import type { SourceStatus } from "../types/sources";
import { formatDay, formatPeriod, isStale } from "../utils/format";
import "./FreshnessPills.css";

type Props = { sources: SourceStatus[] };

export default function FreshnessPills({ sources }: Props) {
  return (
    <section>
      <h2>Data freshness</h2>
      <p className="section-sub">
        Each dataset is published on its own schedule, so each one shows its own
        date.
      </p>
      <div className="pills">
        {sources.map((s) => {
          const status =
            s.dataTo === null ? "missing" : isStale(s.dataTo, s.staleAfterDays) ? "stale" : "ok";
          return (
            <div key={s.id} className={`pill ${status}`}>
              <strong>{s.label}</strong>
              <div>
                {s.dataTo === null
                  ? "No data imported yet"
                  : `Data to ${formatPeriod(s.dataTo)}`}
              </div>
              <div className="pill-hint">
                {s.lastImportFailedAt
                  ? `Last import failed ${formatDay(s.lastImportFailedAt)}${s.dataTo ? ", showing previous release" : ""}`
                  : s.publishedAt
                    ? `Updated ${formatDay(s.publishedAt)}`
                    : "Not imported yet"}
              </div>
              <span className="pill-status">
                {status === "missing"
                  ? "Not available"
                  : status === "stale"
                    ? "⚠ Stale"
                    : "Up to date"}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
