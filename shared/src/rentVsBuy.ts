/**
 * rentVsBuy.ts
 * Compares the unrecoverable cost of buying (interest, stamp duty, fees,
 * maintenance) with the cost of renting over the same number of years.
 * Capital repaid is NOT a cost: it becomes equity in the home.
 */

import { monthlyPayment, remainingBalance } from "./mortgage";
import { stampDuty } from "./stampDuty";

export type RentVsBuyInput = {
  price: number;
  deposit: number;
  annualRatePct: number;
  termYears: number;
  monthlyRent: number;
  years: number;
  rentGrowthPct: number;
  firstTimeBuyer: boolean;
  oneOffFees?: number;
  maintenancePct?: number;
};

export type RentVsBuyResult = {
  loan: number;
  monthlyPayment: number;
  interestPaid: number;
  capitalRepaid: number;
  stampDuty: number;
  fees: number;
  maintenance: number;
  buyCost: number;
  rentCost: number;
};

export function compareRentVsBuy(input: RentVsBuyInput): RentVsBuyResult {
  const {
    price,
    deposit,
    annualRatePct,
    termYears,
    monthlyRent,
    years,
    rentGrowthPct,
    firstTimeBuyer,
    oneOffFees = 2_500,
    maintenancePct = 1,
  } = input;

  if (deposit < 0 || deposit > price)
    throw new RangeError("deposit must be between 0 and price");
  if (years <= 0) throw new RangeError("years must be > 0");
  if (monthlyRent < 0) throw new RangeError("monthlyRent must be >= 0");

  const loan = price - deposit;
  const payment = monthlyPayment(loan, annualRatePct, termYears);
  const months = Math.min(years * 12, termYears * 12);
  const balance = remainingBalance(loan, annualRatePct, termYears, months);
  const capitalRepaid = loan - balance;
  const interestPaid = payment * months - capitalRepaid;

  const sdlt = stampDuty(price, firstTimeBuyer);
  const maintenance = price * (maintenancePct / 100) * years;

  let rentCost = 0;
  for (let y = 0; y < years; y++) {
    rentCost += monthlyRent * 12 * Math.pow(1 + rentGrowthPct / 100, y);
  }

  return {
    loan,
    monthlyPayment: payment,
    interestPaid,
    capitalRepaid,
    stampDuty: sdlt,
    fees: oneOffFees,
    maintenance,
    buyCost: interestPaid + sdlt + oneOffFees + maintenance,
    rentCost,
  };
}
