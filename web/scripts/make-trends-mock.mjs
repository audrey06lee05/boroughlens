/**
 * make-trends-mock.mjs
 * One-off script: generates public/mocks/trends.json (24 months of
 * fake history per borough and metric), based on overview.json.
 * Run from the web folder: node scripts/make-trends-mock.mjs
 */

import { readFileSync, writeFileSync } from "node:fs";

const boroughs = JSON.parse(readFileSync("public/mocks/overview.json", "utf8"));

function months(end, count) {
  const [y, m] = end.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(y, m - 1 - (count - 1 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
}

function series(latest, growth, end, wobbleSize) {
  return months(end, 24).map((period, i) => {
    const yearsBack = (23 - i) / 12;
    const wobble = i === 23 ? 1 : 1 + Math.sin(i * 0.9 + latest) * wobbleSize;
    const value = (latest / Math.pow(1 + growth, yearsBack)) * wobble;
    return { period, value: Math.round(value * 10) / 10 };
  });
}

const out = boroughs.flatMap((b) => [
  {
    code: b.code,
    metric: "crime",
    points: series(b.crimePer1000.value / 12, 0, b.crimePer1000.period, 0.08),
  },
  {
    code: b.code,
    metric: "rent",
    points: series(
      b.averageRent.value,
      b.averageRent.annualChange ?? 0,
      b.averageRent.period,
      0.005,
    ),
  },
  {
    code: b.code,
    metric: "price",
    points: series(
      b.averagePrice.value,
      b.averagePrice.annualChange ?? 0,
      b.averagePrice.period,
      0.01,
    ),
  },
]);

writeFileSync("public/mocks/trends.json", JSON.stringify(out, null, 2));
console.log(`Wrote ${out.length} series`);
