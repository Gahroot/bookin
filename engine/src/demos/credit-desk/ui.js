// `ui` payloads for the page. Plain, pre-formatted strings: the browser renders them and does no math.
import { usd, usdM, pct, mult, int } from './format.js';
import { LENDER, POLICY, TYPE_LABEL, PURPOSE_LABEL, productLabel } from './policy.js';
import { LABELS } from './extract.js';

export function fieldValue(k, v) {
  if (v == null) return '—';
  switch (k) {
    case 'loan_amount': case 'senior_loan_amount': case 'purchase_price': case 'capex_budget': case 'total_cost': case 'as_is_value': case 'noi': return usd(v);
    case 'fixed_rate': case 'index_rate': case 'senior_rate': return pct(v, 2);
    case 'occupancy': return pct(v, 0);
    case 'spread_bps': return `${v} bps`;
    case 'term_months': return `${v} months`;
    case 'amort_years': return v === 0 ? 'Interest-only' : `${v} years`;
    case 'units': case 'square_feet': return int(v);
    case 'year_built': return String(v);
    case 'property_type': return TYPE_LABEL[v] || v;
    case 'purpose': return PURPOSE_LABEL[v] || v;
    case 'product': return productLabel(v);
    case 'rate_type': return v === 'fixed' ? 'Fixed' : 'Floating';
    default: return String(v);
  }
}

export const dealTitle = (d) => d.property_name || `${TYPE_LABEL[d.property_type] || 'Property'}${d.city ? ` in ${d.city}` : ''}`;
export const dealSubtitle = (d, loan = d.loan_amount) => [loan != null ? `${usdM(loan)} ${productLabel(d.product)?.toLowerCase() || 'loan'}` : null,
  [TYPE_LABEL[d.property_type], d.purpose ? PURPOSE_LABEL[d.purpose].toLowerCase() : null].filter(Boolean).join(' '), [d.city, d.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ');

export function intakeUi(x) {
  return {
    type: 'intake', deal_id: x.id, title: dealTitle(x.deal), subtitle: dealSubtitle(x.deal),
    fields: Object.entries(x.fields).map(([k, f]) => ({ key: k, label: LABELS[k], value: fieldValue(k, f.value), sources: f.sources, verified: f.verified || (k === 'total_cost' && x.derived.length > 0) })),
    missing: x.missing, helpful: x.helpful, flags: x.flags, derived: x.derived,
  };
}

export function screenUi(id, deal, rules, rec) {
  return { type: 'screen', deal_id: id, title: dealTitle(deal), policy: `${POLICY.name} · ${POLICY.id}`, policy_note: POLICY.label, rules, recommendation: rec,
    counts: { pass: rules.filter((r) => r.status === 'pass').length, fail: rules.filter((r) => r.status === 'fail').length, missing: rules.filter((r) => r.status === 'missing').length } };
}

const metricRows = (uw) => [
  ['LTV', pct(uw.metrics.ltv), uw.checks.find((c) => c.key === 'ltv')],
  ['LTC', uw.metrics.ltc == null ? 'n/a' : pct(uw.metrics.ltc), uw.checks.find((c) => c.key === 'ltc')],
  ['DSCR (NCF)', mult(uw.metrics.dscr), uw.checks.find((c) => c.key === 'dscr')],
  ['Debt yield', pct(uw.metrics.debt_yield), uw.checks.find((c) => c.key === 'debt_yield')],
].map(([label, value, c]) => ({ label, value, limit: c ? c.limitLabel : '—', status: c ? (c.pass ? 'pass' : 'fail') : 'n_a' }));

export function underwriteUi(id, deal, uw, base) {
  const rows = metricRows(uw);
  const b = base ? metricRows(base) : null;
  return {
    type: 'underwriting', deal_id: id, title: dealTitle(deal), scenario: uw.scenario, what_if: Boolean(base),
    metrics: rows.map((r, i) => ({ ...r, base: b && b[i] ? b[i].value : null })),
    lines: [
      ['Loan analyzed', usd(uw.inputs.loan)], ...(uw.inputs.senior_loan ? [['Senior loan ahead', usd(uw.inputs.senior_loan)]] : []),
      ['NOI', usd(uw.cash_flow.noi)], ['Replacement reserves', usd(uw.cash_flow.replacement_reserves)], ['Net cash flow', usd(uw.cash_flow.ncf)],
      ['Note rate', pct(uw.rates.coupon, 2)], ['Sizing rate', pct(uw.rates.sizing_rate, 2)], ['Annual debt service', usd(uw.debt_service.total)],
    ].map(([label, value]) => ({ label, value })),
    sizing: { max_loan: usd(uw.sizing.max_loan), binding: uw.to_meet_policy.binding_constraint, within: uw.sizing.request_within_max,
      rows: uw.sizing.constraints.map((c) => ({ label: c.label, value: usd(c.max_loan), detail: c.detail, binding: c.key === uw.sizing.binding })) },
    sensitivity: uw.sensitivity.map((s) => ({ case: s.case, dscr: mult(s.dscr), ltv: pct(s.ltv), debt_yield: pct(s.debt_yield), ok: s.breaches.length === 0 })),
    assumptions: uw.assumptions,
    actions: followUps(uw),
  };
}

export function compsUi(id, deal, c) {
  return { type: 'comps', deal_id: id, title: dealTitle(deal), note: c.note,
    rows: c.comps.map((r) => ({ id: r.id, name: r.name, sold: r.sold, size: r.size, price: usd(r.price), per: usd(r.price_per), cap: pct(r.cap_rate, 2) })),
    per_label: `Price / ${c.basis.replace('price per ', '')}`,
    summary: [
      `Median cap rate ${pct(c.median_cap_rate, 2)} → ${c.implied_value_by_cap_rate ? usd(c.implied_value_by_cap_rate) : 'n/a'}`,
      `Median ${c.basis} ${usd(c.median_price_per)} → ${c.implied_value_by_price_per ? usd(c.implied_value_by_price_per) : 'n/a'}`,
      `Broker value ${usd(c.broker_value)}`,
    ],
    flag: c.flag };
}

export function followUps(uw) {
  const out = [{ label: 'Rate +50 bps?', send: 'What if the rate is 50 bps higher?' }];
  if (!uw.sizing.request_within_max || uw.checks.some((c) => !c.pass)) out.push({ label: 'What would make this approvable?', send: 'What would make this approvable?' });
  else out.push({ label: 'NOI down 15%?', send: 'What if NOI comes in 15% lower?' });
  out.push({ label: 'Size to policy', send: `Re-run the numbers at the policy max loan of ${usd(uw.sizing.max_loan)}.` });
  return out;
}

export function memoUi({ id, rec, deal, uw, rules, comps, narrative, sources, date }) {
  const termRow = (label, k, src) => ({ label, value: fieldValue(k, deal[k]), sources: src[k] || [] });
  const src = sources.byField;
  const rate = deal.rate_type === 'floating' && deal.spread_bps != null
    ? `${deal.index_name || 'SOFR'} + ${deal.spread_bps} bps (${pct(uw.rates.coupon, 2)} all-in${uw.scenario_inputs.rate_change_bps ? `, incl. ${uw.scenario_inputs.rate_change_bps} bps what-if` : ''})`
    : pct(uw.rates.coupon, 2);
  return {
    type: 'memo', lender: `${LENDER} (fictional)`, memo_id: id, date, title: dealTitle(deal), subtitle: dealSubtitle(deal, uw.inputs.loan), scenario: uw.scenario,
    recommendation: { decision: rec.decision, label: rec.label, rationale: narrative.recommendation_rationale, conditions: narrative.conditions },
    summary: narrative.summary,
    terms: [
      { label: 'Borrower / sponsor', value: deal.sponsor_name || 'Not stated', sources: src.sponsor_name || [] },
      { label: 'Product', value: productLabel(deal.product) || '—', sources: src.product || [] },
      { label: 'Loan amount', value: usd(uw.inputs.loan), sources: uw.scenario_inputs.loan_amount != null ? [] : src.loan_amount || [] },
      ...(deal.senior_loan_amount ? [termRow('Senior loan ahead', 'senior_loan_amount', src)] : []),
      { label: 'Rate', value: rate, sources: [...(src.spread_bps || []), ...(src.fixed_rate || []), ...(src.index_rate || [])] },
      termRow('Term', 'term_months', src),
      { label: 'Amortization', value: fieldValue('amort_years', deal.amort_years ?? 0), sources: src.amort_years || [] },
      termRow('Purpose', 'purpose', src),
      ...(deal.purchase_price ? [termRow('Purchase price', 'purchase_price', src)] : []),
      ...(deal.capex_budget ? [termRow('Capex budget', 'capex_budget', src)] : []),
      { label: 'As-is value', value: usd(uw.inputs.as_is_value), sources: src.as_is_value || [] },
      { label: 'In-place NOI', value: usd(uw.inputs.noi), sources: src.noi || [] },
      { label: 'Property', value: [fieldValue('property_type', deal.property_type), deal.units ? `${int(deal.units)} ${deal.property_type === 'hospitality' ? 'keys' : 'units'}` : null, deal.square_feet ? `${int(deal.square_feet)} SF` : null, deal.year_built ? `built ${deal.year_built}` : null, deal.occupancy != null ? `${pct(deal.occupancy, 0)} occupied` : null].filter(Boolean).join(', '),
        sources: [...new Set([...(src.property_type || []), ...(src.units || []), ...(src.square_feet || []), ...(src.occupancy || [])])] },
      { label: 'Broker', value: [deal.broker_name, deal.broker_firm].filter(Boolean).join(', ') || 'Not stated', sources: src.broker_name || [] },
    ],
    metrics: metricRows(uw).concat([
      { label: 'Implied cap rate', value: pct(uw.metrics.implied_cap_rate, 2), limit: '—', status: 'n_a' },
      { label: 'Annual debt service', value: usd(uw.debt_service.total), limit: '—', status: 'n_a' },
    ]),
    sizing: { max_loan: usd(uw.sizing.max_loan), binding: uw.to_meet_policy.binding_constraint, within: uw.sizing.request_within_max,
      rows: uw.sizing.constraints.map((c) => ({ label: c.label, value: usd(c.max_loan), detail: c.detail, binding: c.key === uw.sizing.binding })) },
    sensitivity: uw.sensitivity.map((s) => ({ case: s.case, dscr: mult(s.dscr), ltv: pct(s.ltv), debt_yield: pct(s.debt_yield), ok: s.breaches.length === 0 })),
    comps: comps && comps.ok ? { rows: comps.comps.map((r) => ({ id: r.id, name: r.name, price: usd(r.price), per: usd(r.price_per), cap: pct(r.cap_rate, 2) })),
      summary: `Median cap rate ${pct(comps.median_cap_rate, 2)} implies ${usd(comps.implied_value_by_cap_rate)} vs the broker’s ${usd(comps.broker_value)}.`, flag: comps.flag } : null,
    risks: narrative.risks,
    exceptions: rules.filter((r) => r.status === 'fail' || r.status === 'missing').map((r) => ({ id: r.id, rule: r.rule, status: r.status, actual: r.actual, limit: r.limit, text: r.text })),
    assumptions: uw.assumptions,
    sources: sources.list,
    policy: { name: POLICY.name, id: POLICY.id, note: POLICY.label },
    footer: 'Synthetic deal, fictional lender. Figures, sizing, policy checks and the recommendation come from a deterministic decimal engine. The summary, rationale, risks and conditions were drafted by AI and checked: every number in them traces to an engine output or the email.',
    actions: followUps(uw),
  };
}
