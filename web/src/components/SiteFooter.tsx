/**
 * SiteFooter.tsx
 * Footer shown on every page: links to each data source and the
 * main limitations of the data.
 */

import "./SiteFooter.css";

const SOURCES = [
  {
    label: "Police UK API",
    note: "street-level crime",
    url: "https://data.police.uk/docs/",
  },
  {
    label: "ONS Price Index of Private Rents",
    note: "average rents",
    url: "https://www.ons.gov.uk/economy/inflationandpriceindices/bulletins/privaterentandhousepricesuk/latest",
  },
  {
    label: "UK House Price Index",
    note: "average prices",
    url: "https://www.gov.uk/government/collections/uk-house-price-index-reports",
  },
  {
    label: "Bank of England",
    note: "quoted mortgage rates",
    url: "https://www.bankofengland.co.uk/boeapps/database/",
  },
  {
    label: "ONS mid-year population estimates",
    note: "population",
    url: "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/datasets/estimatesofthepopulationforenglandandwales",
  },
  {
    label: "ONS Census 2021 (TS001)",
    note: "population fallback",
    url: "https://www.ons.gov.uk/datasets/TS001/editions/2021/versions/1",
  },
];

const LIMITATIONS = [
  "Crime figures cover reported street crime only, with locations approximated by Police UK.",
  "Per-1,000 rates use ONS mid-year population estimates for the same year (yearly, so they lag a little), falling back to Census 2021 if none are loaded.",
  "Rents and prices are borough averages, not individual properties.",
  "The rent vs buy estimate ignores house-price growth and investment returns on your deposit.",
  'BoroughLens doesn\'t produce a "liveability" score. It shows cited figures and leaves the judgement to you.',
];

export default function SiteFooter() {
  return (
    <footer className="site-footer" id="sources">
      <div className="site-footer-inner">
        <div>
          <h4>Sources</h4>
          <ul>
            {SOURCES.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.label}
                </a>
                : {s.note}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4>Limitations</h4>
          <ul>
            {LIMITATIONS.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
