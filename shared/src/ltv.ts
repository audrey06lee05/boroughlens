/**
 * ltv.ts
 * Loan-to-value: what percentage of the price is borrowed, and which
 * Bank of England rate band (60/75/85/90/95%) that falls into.
 */

export const LTV_BANDS = [60, 75, 85, 90, 95] as const;
export type LtvBand = (typeof LTV_BANDS)[number];

export function loanToValue(price: number, deposit: number): number {
  if (price <= 0) throw new RangeError("price must be > 0");
  if (deposit < 0 || deposit > price)
    throw new RangeError("deposit must be between 0 and price");
  return ((price - deposit) / price) * 100;
}

export function ltvBand(ltvPct: number): LtvBand | null {
  for (const band of LTV_BANDS) {
    if (ltvPct <= band + 1e-9) return band;
  }
  return null;
}
