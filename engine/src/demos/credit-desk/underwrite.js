// Deterministic underwriting engine (ported from the Credit Desk kit's credit/underwriting.ts, simplified to an
// NOI-based bridge/mezz view). Identical inputs give identical outputs. All arithmetic is BigInt fixed-point (decimal.js);
// numbers only become JS numbers after rounding. No AI is involved in any figure here.
import * as D from './decimal.js';
import { POLICY, limitsFor } from './policy.js';
import { usd, usdM, pct, mult, bps } from './format.js';

const DAYS = D.div(365, 360); // Actual/360 interest-only convention

/** Annual debt service: interest-only on Actual/360, or 12 × the level monthly payment (rounded to cents). */
export function annualDebtService(loan, rate, amortYears = 0) {
  if (!amortYears) return D.round(D.mul(D.mul(loan, rate), DAYS), 2);
  const n = amortYears * 12, i = D.div(rate, 12);
  if (D.isZero(i)) return D.round(D.mul(D.round(D.div(loan, n), 2), 12), 2);
  const p = D.powInt(D.add(1, i), n);
  const factor = D.div(D.mul(i, p), D.sub(p, D.dec(1)));
  return D.mul(D.round(D.mul(loan, factor), 2), 12);
}
/** Debt service per $1 of loan per year (used to size the loan from a DSCR target). */
export function annualConstant(rate, amortYears = 0) {
  return D.div(annualDebtService(1_000_000_000, rate, amortYears), 1_000_000_000);
}

/** Coupon of the requested loan: fixed rate, or index + spread (index assumed from policy when not stated). */
export function couponOf(deal, policy = POLICY) {
  if (deal.rate_type === 'fixed' && deal.fixed_rate != null) return { rate: D.dec(deal.fixed_rate), assumed: null };
  if (deal.rate_type === 'floating' && deal.spread_bps != null) {
    const idx = deal.index_rate ?? policy.indexAssumption.rate;
    return { rate: D.add(idx, D.div(deal.spread_bps, 10000)), assumed: deal.index_rate == null ? `${policy.indexAssumption.name} assumed at ${pct(policy.indexAssumption.rate, 2)} (illustrative; the email gives no index level)` : null };
  }
  if (deal.fixed_rate != null) return { rate: D.dec(deal.fixed_rate), assumed: null };
  return { rate: null, assumed: null };
}

export function reservesOf(deal, policy = POLICY) {
  const r = policy.reserves[deal.property_type];
  if (r && r.perUnit && deal.units) return { amount: D.mul(r.perUnit, deal.units), basis: `${usd(r.perUnit)} per unit × ${deal.units}` };
  if (r && r.perSf && deal.square_feet) return { amount: D.mul(r.perSf, deal.square_feet), basis: `$${r.perSf.toFixed(2)} per SF × ${deal.square_feet.toLocaleString('en-US')} SF` };
  return { amount: 0n, basis: 'No unit or SF count, so no reserve deducted' };
}

const REQUIRED = [['loan_amount', 'loan amount'], ['as_is_value', 'as-is value'], ['noi', 'NOI']];

/** Core metrics for one set of inputs (no sensitivity). */
function compute(deal, lim, policy, { loan, noi, value, rateShiftBps }) {
  const c = couponOf(deal, policy);
  const coupon = D.add(c.rate, D.div(rateShiftBps, 10000));
  const mezz = deal.product === 'mezzanine';
  const seniorLoan = mezz ? D.dec(deal.senior_loan_amount ?? 0) : 0n;
  const seniorRate = mezz ? D.dec(deal.senior_rate ?? policy.seniorRateAssumption) : 0n;
  const sizingRate = lim.sizingRateFloor != null ? D.max(coupon, lim.sizingRateFloor) : coupon;
  const amort = deal.amort_years || 0;
  const reserves = reservesOf(deal, policy);
  const ncf = D.sub(noi, reserves.amount);
  const seniorDs = mezz ? annualDebtService(seniorLoan, seniorRate, 0) : 0n;
  const loanDs = annualDebtService(loan, sizingRate, amort);
  const totalDs = D.add(seniorDs, loanDs);
  const totalDebt = D.add(loan, seniorLoan);
  const cost = deal.total_cost;
  const m = {
    coupon, sizingRate, seniorLoan, seniorRate, seniorDs, loanDs, totalDs, totalDebt, ncf, reserves, noi: D.dec(noi), value: D.dec(value), loan: D.dec(loan),
    ltv: D.div(totalDebt, value), ltc: cost ? D.div(totalDebt, cost) : null, dscr: D.isZero(totalDs) ? null : D.div(ncf, totalDs), debtYield: D.div(noi, totalDebt), cap: D.div(noi, value),
  };
  const checks = [
    check('ltv', 'LTV', m.ltv, lim.maxLtv, '<=', 'pct'),
    ...(m.ltc != null ? [check('ltc', 'LTC', m.ltc, lim.maxLtc, '<=', 'pct')] : []),
    ...(m.dscr != null ? [check('dscr', 'DSCR (NCF)', m.dscr, lim.minDscr, '>=', 'x')] : []),
    check('debt_yield', 'Debt yield', m.debtYield, lim.minDebtYield, '>=', 'pct'),
  ];
  return { m, checks, couponAssumed: c.assumed };
}

function check(key, label, actual, limit, comparator, unit) {
  const pass = comparator === '>=' ? D.cmp(actual, limit) >= 0 : D.cmp(actual, limit) <= 0;
  // Relative distance past the limit (0 when passing): drives "approve with conditions" vs "decline as structured".
  const shortfall = pass ? 0 : D.toNum(comparator === '>=' ? D.div(D.sub(limit, actual), limit) : D.div(D.sub(actual, limit), limit), 4);
  const a = D.toNum(actual, 4);
  const fmt = unit === 'pct' ? (x) => pct(x, 1) : mult;
  return { key, label, actual: a, limit, comparator, pass, shortfall, actualLabel: fmt(a), limitLabel: `${comparator === '>=' ? '≥' : '≤'} ${fmt(limit)}` };
}

const n2 = (x) => (x == null ? null : D.toNum(x, 2));
const n4 = (x) => (x == null ? null : D.toNum(x, 4));

/**
 * Full underwriting for a normalized deal and an optional what-if scenario:
 * { rate_change_bps, loan_amount, noi_change_pct, value_change_pct } (nulls = unchanged).
 */
export function underwrite(deal, scenario = {}, policy = POLICY) {
  const lim = limitsFor(deal.product, deal.property_type, policy);
  const missing = REQUIRED.filter(([k]) => deal[k] == null).map(([, l]) => l);
  if (couponOf(deal, policy).rate == null) missing.push('interest rate');
  if (deal.product === 'mezzanine' && deal.senior_loan_amount == null) missing.push('senior loan amount');
  if (!lim) return { ok: false, missing, reason: 'Product is not a senior bridge or mezzanine loan, so the illustrative policy has no limits for it.', checks: [] };
  if (missing.length) return { ok: false, missing, reason: `Cannot underwrite without: ${missing.join(', ')}.`, checks: [] };

  const sc = {
    rate_change_bps: Math.trunc(scenario.rate_change_bps || 0),
    loan_amount: scenario.loan_amount != null && scenario.loan_amount > 0 ? Math.round(scenario.loan_amount) : null,
    noi_change_pct: scenario.noi_change_pct || 0,
    value_change_pct: scenario.value_change_pct || 0,
  };
  const isWhatIf = sc.rate_change_bps !== 0 || sc.loan_amount != null || sc.noi_change_pct !== 0 || sc.value_change_pct !== 0;
  const shift = (base, p) => (p ? D.round(D.mul(base, D.add(1, D.div(p, 100))), 2) : D.dec(base));
  const inputs = { loan: D.dec(sc.loan_amount ?? deal.loan_amount), noi: shift(deal.noi, sc.noi_change_pct), value: shift(deal.as_is_value, sc.value_change_pct), rateShiftBps: sc.rate_change_bps };
  const base = compute(deal, lim, policy, inputs);
  const { m } = base;

  // Sizing: largest requested-tranche loan meeting each policy limit (senior debt ahead is subtracted for mezz).
  const kSize = annualConstant(m.sizingRate, deal.amort_years || 0);
  const constraints = [
    { key: 'ltv', label: `LTV ≤ ${pct(lim.maxLtv, 0)}`, max: D.sub(D.mul(m.value, lim.maxLtv), m.seniorLoan), detail: `${pct(lim.maxLtv, 0)} × value ${usd(n2(m.value))}${m.seniorLoan ? ` − senior ${usd(n2(m.seniorLoan))}` : ''}` },
    ...(deal.total_cost ? [{ key: 'ltc', label: `LTC ≤ ${pct(lim.maxLtc, 0)}`, max: D.sub(D.mul(deal.total_cost, lim.maxLtc), m.seniorLoan), detail: `${pct(lim.maxLtc, 0)} × cost ${usd(deal.total_cost)}${m.seniorLoan ? ` − senior ${usd(n2(m.seniorLoan))}` : ''}` }] : []),
    { key: 'dscr', label: `DSCR ≥ ${mult(lim.minDscr)}`, max: D.div(D.sub(D.div(m.ncf, lim.minDscr), m.seniorDs), kSize), detail: `(NCF ${usd(n2(m.ncf))} ÷ ${mult(lim.minDscr)}${m.seniorDs ? ` − senior debt service ${usd(n2(m.seniorDs))}` : ''}) ÷ ${pct(n4(kSize), 3)} annual constant at ${pct(n4(m.sizingRate), 2)}` },
    { key: 'debt_yield', label: `Debt yield ≥ ${pct(lim.minDebtYield)}`, max: D.sub(D.div(m.noi, lim.minDebtYield), m.seniorLoan), detail: `NOI ${usd(n2(m.noi))} ÷ ${pct(lim.minDebtYield)}${m.seniorLoan ? ` − senior ${usd(n2(m.seniorLoan))}` : ''}` },
    { key: 'size', label: `Product max ${usdM(lim.maxLoan)}`, max: D.dec(lim.maxLoan), detail: `${lim.label} size limit` },
  ].map((c) => ({ ...c, max: D.max(0n, c.max) }));
  const binding = constraints.reduce((a, c) => (D.cmp(c.max, a.max) < 0 ? c : a));
  const maxLoan = D.floorTo(binding.max, policy.sizingRoundTo);

  // What it would take for the requested structure to pass every metric rule.
  const needNoi = D.max(D.add(D.mul(m.totalDs, lim.minDscr), m.reserves.amount), D.mul(m.totalDebt, lim.minDebtYield));
  const needValue = D.div(m.totalDebt, lim.maxLtv);
  // Highest note rate at which the requested loan still meets DSCR (interest-only loans only).
  const maxCoupon = deal.amort_years ? null : D.max(0n, D.div(D.sub(D.div(m.ncf, lim.minDscr), m.seniorDs), D.mul(m.loan, DAYS)));
  const toMeet = {
    max_loan: n2(maxLoan),
    binding_constraint: binding.label,
    loan_reduction_needed: n2(D.max(0n, D.sub(m.loan, maxLoan))),
    noi_needed_for_request: n2(D.round(needNoi, 2)),
    value_needed_for_request: n2(D.round(needValue, 2)),
    max_rate_for_request_dscr: maxCoupon != null ? n4(maxCoupon) : null,
    note: lim.sizingRateFloor != null && maxCoupon != null && D.cmp(maxCoupon, lim.sizingRateFloor) < 0
      ? `DSCR is sized at no less than the ${pct(lim.sizingRateFloor, 2)} floor, so a lower rate alone cannot fix coverage.` : null,
  };

  // Sensitivity on the (scenario) structure.
  const sens = [
    ['Base', 0, 0, 0], ['Rate +50 bps', 50, 0, 0], ['Rate +100 bps', 100, 0, 0], ['Rate +200 bps', 200, 0, 0],
    ['NOI −10%', 0, -10, 0], ['NOI −20%', 0, -20, 0], ['Value −10%', 0, 0, -10],
  ].map(([label, r, n, v]) => {
    const s = compute(deal, lim, policy, { loan: inputs.loan, noi: shift(inputs.noi, n), value: shift(inputs.value, v), rateShiftBps: sc.rate_change_bps + r });
    return { case: label, dscr: n4(s.m.dscr), ltv: n4(s.m.ltv), debt_yield: n4(s.m.debtYield), breaches: s.checks.filter((c) => !c.pass).map((c) => c.label) };
  });

  const assumptions = [base.couponAssumed,
    deal.product === 'mezzanine' && deal.senior_rate == null ? `Senior loan rate assumed at ${pct(policy.seniorRateAssumption, 2)} (illustrative; the email gives none)` : null,
    m.reserves.amount === 0n ? 'No unit or SF count in the email, so no replacement reserve was deducted' : null,
    deal.amort_years ? null : 'Interest-only, Actual/360',
  ].filter(Boolean);

  return {
    ok: true,
    scenario: isWhatIf ? describeScenario(sc) : 'As requested',
    scenario_inputs: sc,
    policy: `${policy.name} (${policy.id}), illustrative`,
    product: lim.label,
    inputs: { loan: n2(m.loan), senior_loan: m.seniorLoan ? n2(m.seniorLoan) : null, noi: n2(m.noi), as_is_value: n2(m.value), total_cost: deal.total_cost ?? null },
    cash_flow: { noi: n2(m.noi), replacement_reserves: n2(m.reserves.amount), reserves_basis: m.reserves.basis, ncf: n2(m.ncf) },
    rates: { coupon: n4(m.coupon), sizing_rate: n4(m.sizingRate), senior_rate: m.seniorLoan ? n4(m.seniorRate) : null },
    debt_service: { requested_loan: n2(m.loanDs), senior: m.seniorDs ? n2(m.seniorDs) : null, total: n2(m.totalDs) },
    metrics: {
      total_debt: n2(m.totalDebt), ltv: n4(m.ltv), ltc: n4(m.ltc), dscr: n4(m.dscr), debt_yield: n4(m.debtYield), implied_cap_rate: n4(m.cap),
      loan_per_unit: deal.units ? n2(D.div(m.totalDebt, deal.units)) : null, loan_per_sf: deal.square_feet ? n2(D.div(m.totalDebt, deal.square_feet)) : null,
    },
    limits: { max_ltv: lim.maxLtv, max_ltc: lim.maxLtc, min_dscr: lim.minDscr, min_debt_yield: lim.minDebtYield, sizing_rate_floor: lim.sizingRateFloor, hospitality_overlay: Boolean(lim.overlay) },
    checks: base.checks,
    sizing: { constraints: constraints.map((c) => ({ key: c.key, label: c.label, max_loan: n2(D.round(c.max, 2)), detail: c.detail })), binding: binding.key, max_loan: n2(maxLoan), request_within_max: D.cmp(m.loan, maxLoan) <= 0 },
    to_meet_policy: toMeet,
    sensitivity: sens,
    assumptions,
  };
}

export function describeScenario(sc) {
  const parts = [];
  if (sc.rate_change_bps) parts.push(`rate ${bps(sc.rate_change_bps)}`);
  if (sc.loan_amount != null) parts.push(`loan ${usd(sc.loan_amount)}`);
  if (sc.noi_change_pct) parts.push(`NOI ${sc.noi_change_pct > 0 ? '+' : ''}${sc.noi_change_pct}%`);
  if (sc.value_change_pct) parts.push(`value ${sc.value_change_pct > 0 ? '+' : ''}${sc.value_change_pct}%`);
  return `What-if: ${parts.join(', ')}`;
}
