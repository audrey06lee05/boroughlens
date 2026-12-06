/**
 * crimeService.ts
 * Groups Police UK's 14 categories into the 7 shown in the UI, converts totals
 * to a rate per 1,000 residents, and returns every group for every borough
 * (zeros included) in the same order, so the chart's rows always line up.
 */

import type { CrimeDbRow } from "./crimeRepository";

export const CATEGORY_GROUPS: { label: string; categories: string[] }[] = [
  { label: "Violence & sexual offences", categories: ["violent-crime"] },
  { label: "Anti-social behaviour", categories: ["anti-social-behaviour"] },
  { label: "Theft from the person", categories: ["theft-from-the-person"] },
  { label: "Vehicle crime", categories: ["vehicle-crime"] },
  { label: "Shoplifting", categories: ["shoplifting"] },
  { label: "Burglary", categories: ["burglary"] },
];
export const OTHER_LABEL = "Other";

export type CrimeBreakdown = {
  code: string;
  periodFrom: string;
  periodTo: string;
  categories: { category: string; per1000: number }[];
};

function groupOf(category: string): string {
  return CATEGORY_GROUPS.find((g) => g.categories.includes(category))?.label ?? OTHER_LABEL;
}

export function toCrimeBreakdowns(rows: CrimeDbRow[]): CrimeBreakdown[] {
  const labels = [...CATEGORY_GROUPS.map((g) => g.label), OTHER_LABEL];
  const byBorough = new Map<string, { population: number; from: string; to: string; totals: Map<string, number> }>();

  for (const row of rows) {
    let b = byBorough.get(row.gss_code);
    if (!b) {
      b = { population: row.population, from: row.period_from, to: row.period_to, totals: new Map() };
      byBorough.set(row.gss_code, b);
    }
    const label = groupOf(row.category);
    b.totals.set(label, (b.totals.get(label) ?? 0) + row.crimes);
  }

  return [...byBorough].map(([code, b]) => ({
    code,
    periodFrom: b.from,
    periodTo: b.to,
    categories: labels.map((label) => ({
      category: label,
      per1000: Math.round(((b.totals.get(label) ?? 0) / b.population) * 1000 * 10) / 10,
    })),
  }));
}
