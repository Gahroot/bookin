// Qualification rule (documented in README). A visitor goes to Nolan's calendar when ALL of these hold:
//   1. budget lower bound >= $25,000        (Nolan's project minimum)
//   2. role is owner or executive           (someone who can decide)
//   3. a real problem is described          (at least a short sentence)
//   4. the business is established          ("pre-revenue" fails; revenue not shared does not)
// Unknown / "not sure" values fail the rule they belong to. Deliberately simple and deterministic.
export const MIN_BUDGET = 25_000;
export const DECISION_ROLES = new Set(['owner', 'executive']);

export function lowerBound(v) {
  const s = String(v || '').toLowerCase().replace(/,/g, '');
  if (!s || /not[- ]?sure|pre-?revenue|unknown/.test(s)) return null;
  if (/^under|^<|^less/.test(s)) return 0;
  const m = s.match(/\$?\s*(\d+(?:\.\d+)?)\s*(k|m|mm|million|thousand)?/);
  if (!m) return null;
  const n = Number(m[1]);
  const mult = { k: 1e3, thousand: 1e3, m: 1e6, mm: 1e6, million: 1e6 }[m[2]] || 1;
  return n * mult;
}

export function qualify({ budget, revenue, role, projectDetails }) {
  const b = lowerBound(budget);
  const reasons = [];
  if (b == null) reasons.push('budget_unknown');
  else if (b < MIN_BUDGET) reasons.push('budget_below_minimum');
  if (!DECISION_ROLES.has(String(role || '').toLowerCase())) reasons.push('not_decision_maker');
  if (/pre-?revenue/i.test(String(revenue || ''))) reasons.push('not_established');
  if (String(projectDetails || '').trim().length < 15) reasons.push('problem_unknown');
  return { qualified: reasons.length === 0, reasons, reason: reasons.join(',') || 'budget>=25k,decision maker,real problem' };
}
