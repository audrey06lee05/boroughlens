/**
 * stampDuty.ts
 * Stamp Duty Land Tax (England & NI) for a main home, including
 * first-time buyer relief. Rates are stored as data so they're easy to update.
 * Rates in force from 1 April 2025.
 */

type Band = { upTo: number; rate: number };

export const STANDARD_BANDS: Band[] = [
  { upTo: 125_000, rate: 0 },
  { upTo: 250_000, rate: 0.02 },
  { upTo: 925_000, rate: 0.05 },
  { upTo: 1_500_000, rate: 0.1 },
  { upTo: Infinity, rate: 0.12 },
];

export const FIRST_TIME_BUYER_BANDS: Band[] = [
  { upTo: 300_000, rate: 0 },
  { upTo: 500_000, rate: 0.05 },
];

export const FIRST_TIME_BUYER_MAX_PRICE = 500_000;

function taxBySlices(price: number, bands: Band[]): number {
  let tax = 0;
  let lower = 0;
  for (const band of bands) {
    if (price <= lower) break;
    const slice = Math.min(price, band.upTo) - lower;
    tax += slice * band.rate;
    lower = band.upTo;
  }
  return tax;
}

export function stampDuty(price: number, firstTimeBuyer: boolean): number {
  if (price < 0) throw new RangeError("price must be >= 0");

  const useRelief = firstTimeBuyer && price <= FIRST_TIME_BUYER_MAX_PRICE;
  const bands = useRelief ? FIRST_TIME_BUYER_BANDS : STANDARD_BANDS;
  return Math.floor(taxBySlices(price, bands));
}
