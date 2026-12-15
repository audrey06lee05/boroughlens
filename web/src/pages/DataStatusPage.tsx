/**
 * DataStatusPage.tsx
 * "/status" page: how fresh each data source is, with a detailed table
 * of dates and the result of the last import.
 */

import FreshnessPills from "../components/FreshnessPills";
import type { SourceStatus } from "../types/sources";
import { formatDay, formatPeriod, isStale } from "../utils/format";
import "./DataStatusPage.css";

type Props = { sources: SourceStatus[] };

export default function DataStatusPage({ sources }: Props) {
  return (
    <>
      <h1>Data status</h1>
      <p className="section-sub">
        BoroughLens imports each source on a schedule. If an import fails, the
        previous data keeps being shown until the next successful import.
      </p>
      <FreshnessPills sources={sources} />
      <section className="panel">
        <h2>Details</h2>
        <div className="table-scroll">
          <table className="status-table">
            <thead>
              <tr>
                <th>Source</th>
                <th>Data to</th>
                <th>Updated</th>
                <th>Last import</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => (
                <tr key={s.id}>
                  <td data-label="Source">{s.label}</td>
                  <td data-label="Data to">{s.dataTo ? formatPeriod(s.dataTo) : "—"}</td>
                  <td data-label="Updated">{s.publishedAt ? formatDay(s.publishedAt) : "—"}</td>
                  <td data-label="Last import">
                    {s.lastImportFailedAt
                      ? `Failed ${formatDay(s.lastImportFailedAt)}`
                      : "OK"}
                  </td>
                  <td data-label="Status">
                    {s.dataTo === null
                      ? "Not available"
                      : isStale(s.dataTo, s.staleAfterDays)
                        ? "⚠ Stale"
                        : "Up to date"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
