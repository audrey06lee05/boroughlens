/**
 * make-crime-mock.mjs
 * One-off script: generates public/mocks/crime.json (crime per 1,000
 * by category for each borough), based on overview.json.
 * Run from the web folder: node scripts/make-crime-mock.mjs
 */

import { readFileSync, writeFileSync } from "node:fs";

const boroughs = JSON.parse(readFileSync("public/mocks/overview.json", "utf8"));

const SHARES = [
  // ← rough share of all crime in each category
  ["Violence & sexual offences", 0.31],
  ["Anti-social behaviour", 0.19],
  ["Theft from the person", 0.09],
  ["Vehicle crime", 0.08],
  ["Shoplifting", 0.07],
  ["Burglary", 0.06],
  ["Other", 0.2],
];

const out = boroughs.map((b) => {
  const total = b.crimePer1000.value;
  return {
    code: b.code,
    periodFrom: "2025-10",
    periodTo: b.crimePer1000.period,
    categories: SHARES.map(([category, share]) => {
      let tweak = 1;
      if (category === "Theft from the person" && total > 140) tweak = 2.2;
      if (category === "Burglary" && total < 100) tweak = 1.3;
      return { category, per1000: Math.round(total * share * tweak * 10) / 10 };
    }),
  };
});

writeFileSync("public/mocks/crime.json", JSON.stringify(out, null, 2));
console.log(`Wrote ${out.length} boroughs`);
