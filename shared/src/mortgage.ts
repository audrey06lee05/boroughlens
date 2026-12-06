/**
 * mortgage.ts
 * Pure mortgage maths for a standard UK repayment mortgage:
 * the fixed monthly payment, and the balance still owed after a number of months.
 */

export function monthlyPayment(
  loan: number,
  annualRatePct: number,
  termYears: number,
): number {
  if (loan < 0) throw new RangeError("loan must be >= 0");
  if (annualRatePct < 0) throw new RangeError("annualRatePct must be >= 0");
  if (termYears <= 0) throw new RangeError("termYears must be > 0");

  const r = annualRatePct / 100 / 12;
  const n = termYears * 12;

  if (r === 0) return loan / n;
  return (loan * r) / (1 - Math.pow(1 + r, -n));
}

export function remainingBalance(
  loan: number,
  annualRatePct: number,
  termYears: number,
  monthsPaid: number,
): number {
  const n = termYears * 12;
  if (monthsPaid < 0 || monthsPaid > n)
    throw new RangeError("monthsPaid out of range");

  const r = annualRatePct / 100 / 12;
  const payment = monthlyPayment(loan, annualRatePct, termYears);

  if (r === 0) return loan - payment * monthsPaid;
  const growth = Math.pow(1 + r, monthsPaid);
  return loan * growth - (payment * (growth - 1)) / r;
}
