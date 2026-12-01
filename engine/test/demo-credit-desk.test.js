import test from 'node:test';
import assert from 'node:assert/strict';
import { dec, add, sub, mul, div, round, toFixed, toNum, cmp } from '../src/demos/credit-desk/decimal.js';
import { normalize } from '../src/demos/credit-desk/extract.js';
import { underwrite } from '../src/demos/credit-desk/underwrite.js';
import { screen, recommend } from '../src/demos/credit-desk/policy.js';
import { ungroundedNumbers, unknownRefs } from '../src/demos/credit-desk/memo.js';

// Sample 1 from src/lib/demos/credit-desk/samples.ts (synthetic), with the fields the live model extracted.
const EMAIL = `From: Dana Whitfield <dana@calderridge-advisors.example>
To: deals@northgatebridge.example
Subject: Bridge loan request: Harbor Lane Apartments, Columbus, OH

Hi Northgate team,

We're placing acquisition bridge financing for Harbor Lane Apartments, a 184-unit garden-style community in Columbus, OH, built in 1998.

Sponsor: Juniper Row Residential (has closed 11 Midwest apartment deals)
Purchase price: $31,000,000
Capex budget: $2,400,000 (unit interiors and roofs)
As-is appraised value: $31,500,000
T-12 NOI: $1,950,000
Occupancy: 91%

Request: $20,000,000 senior bridge loan
Pricing: SOFR + 340 bps; SOFR is 4.30% today
Term: 24 months, interest-only, plus two 12-month extension options

Happy to send the rent roll and T-12. Closing is targeted for late Q1.

Dana Whitfield
Calder Ridge Capital Advisors`;

const FIELDS = {
  property_name: 'Harbor Lane Apartments', property_type: 'multifamily', city: 'Columbus', state: 'OH', units: 184, square_feet: null,
  year_built: 1998, occupancy: 0.91, product: 'senior_bridge', purpose: 'acquisition', loan_amount: 20000000, senior_loan_amount: null,
  senior_rate: null, purchase_price: 31000000, capex_budget: 2400000, total_cost: null, as_is_value: 31500000, noi: 1950000,
  rate_type: 'floating', fixed_rate: null, index_name: 'SOFR', index_rate: 0.043, spread_bps: 340, term_months: 24, amort_years: 0,
  sponsor_name: 'Juniper Row Residential', broker_name: 'Dana Whitfield', broker_firm: 'Calder Ridge Capital Advisors',
};
const SOURCES = [['loan_amount', '$20,000,000'], ['as_is_value', '$31,500,000'], ['noi', 'T-12 NOI: $1,950,000'], ['spread_bps', '340 bps'],
  ['term_months', '24 months'], ['purchase_price', '$31,000,000']].map(([field, quote]) => ({ field, quote }));
const sample1 = () => normalize({ email_text: EMAIL, ...FIELDS, sources: SOURCES });

test('decimal math is exact where binary floats are not', () => {
  assert.equal(toFixed(add('0.1', '0.2'), 18), '0.300000000000000000');
  assert.equal(toFixed(sub('1', '0.9'), 2), '0.10');
  assert.equal(toFixed(mul('20000000', '0.077'), 2), '1540000.00');
  assert.equal(toFixed(div('1', '3'), 6), '0.333333');
  assert.equal(toFixed(round('2.345', 2), 2), '2.35');
  assert.equal(toFixed(round('-2.345', 2), 2), '-2.35');
  assert.equal(toNum(div('1950000', '20000000'), 4), 0.0975);
  assert.equal(cmp(dec(0.077), '0.077'), 0);
  assert.throws(() => dec('abc'));
});

test('sample 1 extracts and verifies quotes against the email', () => {
  const x = sample1();
  assert.equal(x.deal.loan_amount, 20000000);
  assert.equal(x.deal.spread_bps, 340);
  assert.ok(x.fields.loan_amount.sources.length > 0, 'loan amount quote pinned to an email line');
  assert.deepEqual(x.missing, []);
});

test('sample 1 underwrites to LTV 63.5%, DSCR 1.21x and a DSCR-bound max loan of $21.104M', () => {
  const uw = underwrite(sample1().deal, {});
  assert.equal(uw.ok, true);
  assert.equal(uw.metrics.ltv, 0.6349);
  assert.equal(Math.round(uw.metrics.dscr * 100) / 100, 1.21);
  assert.equal(uw.metrics.debt_yield, 0.0975);
  assert.equal(uw.sizing.max_loan, 21104000);
  assert.equal(uw.sizing.binding, 'dscr');
  assert.equal(uw.sizing.request_within_max, true);
  assert.equal(uw.sensitivity[0].case, 'Base');
});

test('policy screen passes sample 1 and fails the same deal on term, leverage and coverage when pushed', () => {
  const { deal } = sample1();
  const rules = screen(deal, underwrite(deal, {}));
  assert.equal(rules.length, 10);
  assert.ok(rules.every((r) => r.status === 'pass' || r.status === 'n_a'), JSON.stringify(rules.filter((r) => r.status !== 'pass')));
  assert.equal(recommend(rules, underwrite(deal, {})).decision, 'approve');

  const bad = { ...deal, term_months: 48, loan_amount: 26000000 };
  const uw = underwrite(bad, {});
  const failed = screen(bad, uw).filter((r) => r.status === 'fail').map((r) => r.id);
  assert.ok(failed.includes('P6'), 'term over 36 months fails P6');
  assert.ok(failed.includes('P7'), 'LTV over 75% fails P7');
  assert.ok(failed.includes('P9'), 'DSCR under 1.15x fails P9');
  assert.equal(recommend(screen(bad, uw), uw).decision, 'decline');

  const office = { ...deal, property_type: 'office' };
  assert.equal(screen(office, underwrite(office, {})).find((r) => r.id === 'P3').status, 'fail');
});

test('rate +50 bps what-if pushes sample 1 DSCR under the 1.15x minimum', () => {
  const uw = underwrite(sample1().deal, { rate_change_bps: 50 });
  assert.equal(Math.round(uw.metrics.dscr * 100) / 100, 1.14);
  assert.equal(uw.sizing.request_within_max, false);
});

test('memo guard rejects numbers no tool produced and unknown citation ids', () => {
  const { deal } = sample1();
  const uw = underwrite(deal, {});
  const facts = [deal, EMAIL, uw];
  assert.deepEqual(ungroundedNumbers('A $20,000,000 loan at 63.5% LTV and 1.21x DSCR [E7] [P9].', facts), []);
  assert.deepEqual(ungroundedNumbers('The loan is $20,000,000 with a 1.48x DSCR.', facts), ['1.48']);
  assert.ok(ungroundedNumbers('Value supports $40,000,000 of debt.', facts).length === 1);
  assert.deepEqual(unknownRefs('Fine [E7][P9], invented [C9].', new Set(['E7', 'P9'])), ['C9']);
});
