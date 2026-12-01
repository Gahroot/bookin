// ILLUSTRATIVE credit policy for a FICTIONAL lender. Values are typical market reference points chosen for the demo,
// not any real lender's methodology. Screening is deterministic: each rule is pass / fail / missing / n/a with its text.
import { usdM, pct, mult } from './format.js';

export const LENDER = 'Northgate Bridge Lending';

export const POLICY = {
  id: 'NBL-ICP-2026.1',
  name: `${LENDER} illustrative credit policy`,
  label: 'Illustrative policy for a fictional lender. Not a real lender’s credit methodology.',
  products: {
    senior_bridge: { label: 'Senior bridge loan', minLoan: 5_000_000, maxLoan: 50_000_000, maxLtv: 0.75, maxLtc: 0.8, minDscr: 1.15, minDebtYield: 0.08, maxTermMonths: 36, sizingRateFloor: 0.075 },
    mezzanine: { label: 'Mezzanine loan', minLoan: 2_000_000, maxLoan: 15_000_000, maxLtv: 0.85, maxLtc: 0.85, minDscr: 1.05, minDebtYield: 0.07, maxTermMonths: 36, sizingRateFloor: null },
  },
  /** Property-type overlay: hospitality cash flow is more volatile, so leverage is lower and coverage higher. */
  overlays: { hospitality: { ltv: -0.1, ltc: -0.1, dscr: 0.15, debtYield: 0.03 } },
  eligibleTypes: ['multifamily', 'industrial', 'self_storage', 'retail', 'hospitality'],
  eligiblePurposes: ['acquisition', 'refinance', 'recapitalization'],
  excludedStates: ['AK', 'HI', 'PR', 'GU', 'VI', 'AS', 'MP'],
  /** Replacement reserves deducted from NOI to get net cash flow. */
  reserves: { multifamily: { perUnit: 300 }, hospitality: { perUnit: 1500 }, industrial: { perSf: 0.15 }, retail: { perSf: 0.25 }, office: { perSf: 0.3 }, self_storage: { perSf: 0.1 } },
  /** Used only when a floating-rate email gives a spread but no index level. */
  indexAssumption: { name: 'SOFR', rate: 0.043 },
  /** Used only when a mezzanine email gives no senior loan rate. */
  seniorRateAssumption: 0.075,
  sizingRoundTo: 1000,
  /** Metric exceptions within this relative margin of the limit can be approved with conditions. */
  conditionalMargin: 0.1,
};

export const TYPE_LABEL = { multifamily: 'Multifamily', industrial: 'Industrial', self_storage: 'Self storage', retail: 'Retail', hospitality: 'Hospitality', office: 'Office', other: 'Other' };
export const PURPOSE_LABEL = { acquisition: 'Acquisition', refinance: 'Refinance', recapitalization: 'Recapitalization', construction: 'Construction', other: 'Other' };

/** Limits for a deal's product and property type (overlay applied). Null when the product isn't offered. */
export function limitsFor(product, propertyType, policy = POLICY) {
  const p = policy.products[product];
  if (!p) return null;
  const o = policy.overlays[propertyType] || {};
  const r = (x) => Math.round(x * 10000) / 10000; // policy values are 4-dp constants; avoids 0.75-0.1 float noise
  return { ...p, maxLtv: r(p.maxLtv + (o.ltv || 0)), maxLtc: r(p.maxLtc + (o.ltc || 0)), minDscr: r(p.minDscr + (o.dscr || 0)), minDebtYield: r(p.minDebtYield + (o.debtYield || 0)), overlay: o.ltv ? propertyType : null };
}

const S = POLICY.products.senior_bridge, M = POLICY.products.mezzanine, H = POLICY.overlays.hospitality;
/** Rule text, generated from the values above so the words can never drift from the numbers. */
export const RULES = [
  { id: 'P1', key: 'product', title: 'Product', text: 'Senior bridge loans and mezzanine loans only.' },
  { id: 'P2', key: 'size', title: 'Loan size', text: `Senior bridge ${usdM(S.minLoan)} to ${usdM(S.maxLoan)}; mezzanine ${usdM(M.minLoan)} to ${usdM(M.maxLoan)}.` },
  { id: 'P3', key: 'type', title: 'Property type', text: 'Multifamily, industrial, self storage, retail or hospitality. Office, land and other types are outside the box.' },
  { id: 'P4', key: 'purpose', title: 'Purpose', text: 'Acquisition, refinance or recapitalization. No ground-up construction.' },
  { id: 'P5', key: 'market', title: 'Market', text: 'The 48 contiguous states and DC.' },
  { id: 'P6', key: 'term', title: 'Term', text: `Initial term of ${S.maxTermMonths} months or less.` },
  { id: 'P7', key: 'ltv', title: 'Leverage (LTV)', text: `Total debt at most ${pct(S.maxLtv, 0)} of as-is value for senior bridge, ${pct(M.maxLtv, 0)} combined for mezzanine; hospitality ${pct(-H.ltv, 0).replace('%', '')} points lower.` },
  { id: 'P8', key: 'ltc', title: 'Cost basis (LTC)', text: `Total debt at most ${pct(S.maxLtc, 0)} of total cost for senior bridge, ${pct(M.maxLtc, 0)} combined for mezzanine; hospitality ${pct(-H.ltc, 0).replace('%', '')} points lower. Applies when a cost basis is given.` },
  { id: 'P9', key: 'dscr', title: 'Coverage (DSCR)', text: `Net cash flow at least ${mult(S.minDscr)} total debt service for senior bridge (at the higher of the note rate and a ${pct(S.sizingRateFloor, 2)} sizing floor), ${mult(M.minDscr)} combined for mezzanine; hospitality +${H.dscr.toFixed(2)}x.` },
  { id: 'P10', key: 'debt_yield', title: 'Debt yield', text: `NOI at least ${pct(S.minDebtYield)} of total debt for senior bridge, ${pct(M.minDebtYield)} combined for mezzanine; hospitality +${pct(H.debtYield, 0).replace('%', '')} points.` },
];
export const RULE_BY_KEY = Object.fromEntries(RULES.map((r) => [r.key, r]));

/**
 * Screens a normalized deal against the credit box. `uw` is the deterministic underwriting result for the same deal
 * (metric rules P7–P10 use its numbers). Returns every rule with status, actual and limit.
 */
export function screen(deal, uw, policy = POLICY) {
  const lim = limitsFor(deal.product, deal.property_type, policy);
  const out = [];
  const push = (key, status, actual, limit, note) => {
    const r = RULE_BY_KEY[key];
    out.push({ id: r.id, rule: r.title, text: r.text, status, actual: actual ?? null, limit: limit ?? null, ...(note ? { note } : {}) });
  };
  push('product', deal.product == null ? 'missing' : lim ? 'pass' : 'fail', productLabel(deal.product), 'Senior bridge or mezzanine');
  if (!lim) push('size', 'n_a', deal.loan_amount == null ? null : usdM(deal.loan_amount), null, 'No limits for an unsupported product');
  else if (deal.loan_amount == null) push('size', 'missing', null, `${usdM(lim.minLoan)} to ${usdM(lim.maxLoan)}`);
  else push('size', deal.loan_amount >= lim.minLoan && deal.loan_amount <= lim.maxLoan ? 'pass' : 'fail', usdM(deal.loan_amount), `${usdM(lim.minLoan)} to ${usdM(lim.maxLoan)}`);
  push('type', deal.property_type == null ? 'missing' : policy.eligibleTypes.includes(deal.property_type) ? 'pass' : 'fail', TYPE_LABEL[deal.property_type] ?? null, 'Eligible types');
  push('purpose', deal.purpose == null ? 'missing' : policy.eligiblePurposes.includes(deal.purpose) ? 'pass' : 'fail', PURPOSE_LABEL[deal.purpose] ?? null, 'Acquisition, refinance, recap');
  push('market', deal.state == null ? 'missing' : policy.excludedStates.includes(deal.state) ? 'fail' : 'pass', deal.state, 'Contiguous US + DC');
  if (deal.term_months == null) push('term', 'missing', null, `≤ ${lim ? lim.maxTermMonths : S.maxTermMonths} months`);
  else push('term', deal.term_months <= (lim ? lim.maxTermMonths : S.maxTermMonths) ? 'pass' : 'fail', `${deal.term_months} months`, `≤ ${lim ? lim.maxTermMonths : S.maxTermMonths} months`);
  for (const key of ['ltv', 'ltc', 'dscr', 'debt_yield']) {
    const c = uw && uw.checks ? uw.checks.find((k) => k.key === key) : null;
    if (!lim) push(key, 'n_a', null, null, 'No limits for an unsupported product');
    else if (!c) push(key, key === 'ltc' ? 'n_a' : 'missing', null, null, key === 'ltc' ? 'No purchase price or cost basis in the email' : `Needs ${(uw && uw.missing || []).join(', ') || 'more data'}`);
    else push(key, c.pass ? 'pass' : 'fail', c.actualLabel, c.limitLabel);
  }
  return out;
}

const ELIGIBILITY = new Set(['P1', 'P2', 'P3', 'P4', 'P5', 'P6']);
const METRIC_KEY = { P7: 'ltv', P8: 'ltc', P9: 'dscr', P10: 'debt_yield' };

/**
 * Deterministic recommendation from the screen. Eligibility breaches → outside the box; metric breaches within the
 * conditional margin → approve with conditions; larger breaches → decline as structured.
 */
export function recommend(rules, uw, policy = POLICY) {
  const failed = rules.filter((r) => r.status === 'fail');
  const missing = rules.filter((r) => r.status === 'missing');
  const elig = failed.filter((r) => ELIGIBILITY.has(r.id));
  if (elig.length) return { decision: 'decline', label: 'Decline: outside the credit box', reasons: elig.map((r) => r.id) };
  if (missing.length) return { decision: 'more_info', label: 'More information needed', reasons: missing.map((r) => r.id) };
  if (!failed.length) return { decision: 'approve', label: 'Approve', reasons: [] };
  const far = failed.filter((r) => {
    const c = uw.checks.find((k) => k.key === METRIC_KEY[r.id]);
    return !c || c.shortfall > policy.conditionalMargin;
  });
  if (far.length) return { decision: 'decline_as_structured', label: 'Decline as structured', reasons: failed.map((r) => r.id) };
  return { decision: 'approve_with_conditions', label: 'Approve with conditions', reasons: failed.map((r) => r.id) };
}

export function productLabel(p) {
  return p === 'senior_bridge' ? 'Senior bridge loan' : p === 'mezzanine' ? 'Mezzanine loan' : p ? 'Other / not stated' : null;
}
