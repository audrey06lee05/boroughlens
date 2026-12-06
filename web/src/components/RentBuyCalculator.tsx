/**
 * RentBuyCalculator.tsx
 * "Rent vs buy" section: a form of assumptions (pre-filled from the chosen
 * borough's data) and a comparison of what renting vs buying would cost.
 * All maths comes from @boroughlens/shared.
 */

import { useEffect, useState } from "react";
import { compareRentVsBuy, loanToValue, ltvBand } from "@boroughlens/shared";
import type { RentVsBuyInput, RentVsBuyResult } from "@boroughlens/shared";
import type { BoroughOverview } from "../types/overview";
import type { MortgageRate } from "../types/rates";
import { SavedCalcSchema } from "../types/calculator";
import { loadJSON, saveJSON } from "../utils/storage";
import { formatGBP, formatPeriod } from "../utils/format";
import "./RentBuyCalculator.css";

const STORAGE_KEY = "boroughlens:calc:v1";

type Props = {
  boroughs: BoroughOverview[];
  defaultCode: string;
  rates: MortgageRate[];
};

function defaultsFor(b: BoroughOverview): RentVsBuyInput {
  // ← starting values from that borough's data
  const price = b.averagePrice?.value ?? 0;
  return {
    price,
    deposit: Math.round((price * 0.15) / 5_000) * 5_000, // ← 15% deposit, rounded to nearest £5k
    annualRatePct: 4.5,
    termYears: 30,
    monthlyRent: b.averageRent?.value ?? 0,
    years: 5,
    rentGrowthPct: 4,
    firstTimeBuyer: true,
  };
}

function NumberField({
  label,
  value,
  onChange,
  step = 1,
  hint,
  disabled = false,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {hint && <span className="hint"> · {hint}</span>}
      </span>
      <input
        type="number"
        value={value}
        step={step}
        disabled={disabled}
        onChange={(e) =>
          onChange(
            Number.isNaN(e.target.valueAsNumber) ? 0 : e.target.valueAsNumber,
          )
        }
      />
    </label>
  );
}

export default function RentBuyCalculator({
  boroughs,
  defaultCode,
  rates,
}: Props) {
  const [saved] = useState(() => {
    const s = loadJSON(STORAGE_KEY, SavedCalcSchema);
    return s && boroughs.some((b) => b.code === s.code) ? s : null;
  });
  const startBorough =
    boroughs.find((b) => b.code === defaultCode) ?? boroughs[0];
  const [code, setCode] = useState(saved?.code ?? startBorough.code);
  const [inputs, setInputs] = useState<RentVsBuyInput>(
    () => saved?.inputs ?? defaultsFor(startBorough),
  );
  const [overrideRate, setOverrideRate] = useState(
    saved?.overrideRate ?? false,
  );

  useEffect(() => {
    saveJSON(STORAGE_KEY, { code, inputs, overrideRate });
  }, [code, inputs, overrideRate]);

  const borough = boroughs.find((b) => b.code === code) ?? startBorough;

  function update<K extends keyof RentVsBuyInput>(
    key: K,
    value: RentVsBuyInput[K],
  ) {
    setInputs((prev) => ({ ...prev, [key]: value }));
  }

  function changeBorough(newCode: string) {
    // ← new borough → reset to its price and rent
    const b = boroughs.find((x) => x.code === newCode);
    if (!b) return;
    setCode(newCode);
    setInputs(defaultsFor(b));
  }

  const validDeposit =
    inputs.price > 0 && inputs.deposit >= 0 && inputs.deposit <= inputs.price;
  const ltv = validDeposit ? loanToValue(inputs.price, inputs.deposit) : null;
  const band = ltv === null ? null : ltvBand(ltv);
  const bandRate =
    band === null ? undefined : rates.find((r) => r.ltvBand === band);
  const usingBoE = !overrideRate && bandRate !== undefined;
  const effectiveRate = usingBoE ? bandRate.ratePct : inputs.annualRatePct;

  let result: RentVsBuyResult | null = null;
  let error: string | null = null;
  try {
    result = compareRentVsBuy({ ...inputs, annualRatePct: effectiveRate });
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  const max = result ? Math.max(result.rentCost, result.buyCost, 1) : 1;

  return (
    <section className="panel">
      <h2>Rent vs buy estimate</h2>
      <p className="section-sub">
        Defaults come from the borough's latest data. Change any of them to
        match your situation.
      </p>

      <div className="calc">
        <div className="calc-inputs">
          <label className="field">
            <span className="field-label">Borough</span>
            <select
              value={code}
              onChange={(e) => changeBorough(e.target.value)}
            >
              {boroughs.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>

          <NumberField
            label="Property price"
            hint="default: borough average"
            value={inputs.price}
            step={5000}
            onChange={(v) => update("price", v)}
          />
          <div className="row2">
            <NumberField
              label="Deposit"
              value={inputs.deposit}
              step={5000}
              onChange={(v) => update("deposit", v)}
            />
            <NumberField
              label="Term (years)"
              value={inputs.termYears}
              onChange={(v) => update("termYears", v)}
            />
          </div>
          <NumberField
            label="Mortgage rate (%)"
            hint={
              ltv === null
                ? "check deposit"
                : band === null
                  ? `LTV ${ltv.toFixed(0)}%: no standard product, enter your own rate`
                  : usingBoE
                    ? `BoE avg for ${band}% LTV · ${formatPeriod(bandRate.period)}`
                    : `LTV ${ltv.toFixed(0)}% · using your rate`
            }
            value={effectiveRate}
            step={0.05}
            disabled={usingBoE}
            onChange={(v) => update("annualRatePct", v)}
          />
          <label className="check">
            <input
              type="checkbox"
              checked={overrideRate}
              onChange={(e) => {
                if (e.target.checked) update("annualRatePct", effectiveRate);
                setOverrideRate(e.target.checked);
              }}
            />
            Override the BoE rate
          </label>
          <NumberField
            label="Monthly rent"
            hint="default: borough average"
            value={inputs.monthlyRent}
            step={50}
            onChange={(v) => update("monthlyRent", v)}
          />
          <div className="row2">
            <NumberField
              label="Compare over (years)"
              value={inputs.years}
              onChange={(v) => update("years", v)}
            />
            <NumberField
              label="Rent growth / yr (%)"
              value={inputs.rentGrowthPct}
              step={0.5}
              onChange={(v) => update("rentGrowthPct", v)}
            />
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={inputs.firstTimeBuyer}
              onChange={(e) => update("firstTimeBuyer", e.target.checked)}
            />
            First-time buyer (stamp duty relief)
          </label>
          <button
            type="button"
            className="reset"
            onClick={() => {
              setInputs(defaultsFor(borough));
              setOverrideRate(false);
            }}
          >
            Reset to data defaults
          </button>
        </div>

        <div className="calc-results">
          <p className="disclaimer">
            <strong>Estimate only. This is not financial advice.</strong> The
            model ignores house-price growth and investment returns on your
            deposit.
          </p>

          {error && <p className="calc-error">Can't calculate: {error}</p>}

          {result && (
            <>
              <div className="outs">
                <div className="out">
                  <div className="out-k">Monthly mortgage payment</div>
                  <div className="out-v">
                    {formatGBP(result.monthlyPayment)}
                  </div>
                </div>
                <div className="out">
                  <div className="out-k">Interest over {inputs.years} yrs</div>
                  <div className="out-v">{formatGBP(result.interestPaid)}</div>
                </div>
                <div className="out">
                  <div className="out-k">Equity built</div>
                  <div className="out-v">{formatGBP(result.capitalRepaid)}</div>
                </div>
              </div>

              <h3 className="vs-title">
                Costs you don't get back over {inputs.years} years in{" "}
                {borough.name}
              </h3>
              <div className="vs-line">
                <span>Renting</span>
                <div className="track">
                  <div
                    className="fill rent"
                    style={{ width: `${(result.rentCost / max) * 100}%` }}
                  />
                </div>
                <span className="amt">{formatGBP(result.rentCost)}</span>
              </div>
              <div className="vs-line">
                <span>Buying</span>
                <div className="track">
                  <div
                    className="fill buy"
                    style={{ width: `${(result.buyCost / max) * 100}%` }}
                  />
                </div>
                <span className="amt">{formatGBP(result.buyCost)}</span>
              </div>

              <dl className="breakdown">
                <div>
                  <dt>Mortgage interest</dt>
                  <dd>{formatGBP(result.interestPaid)}</dd>
                </div>
                <div>
                  <dt>Stamp duty</dt>
                  <dd>{formatGBP(result.stampDuty)}</dd>
                </div>
                <div>
                  <dt>Legal & survey fees</dt>
                  <dd>{formatGBP(result.fees)}</dd>
                </div>
                <div>
                  <dt>Maintenance (1% / yr)</dt>
                  <dd>{formatGBP(result.maintenance)}</dd>
                </div>
              </dl>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
