import test from 'node:test';
import assert from 'node:assert/strict';
import demo from '../src/demos/ask-the-business.js';
import { ASSERTIONS, EVIDENCE } from '../src/demos/ask-the-business/data.js';

const tool = (name) => demo.tools.find((t) => t.name === name);
const run = (name, args) => tool(name).run(args);
const AM = 'asset_manager';
const LA = 'leasing_agent';
const at = { valid_at: null, known_at: null };

test('module: strict schemas require a role enum on every tool', () => {
  assert.equal(demo.slug, 'ask-the-business');
  for (const t of demo.tools) {
    const p = t.parameters;
    assert.equal(p.additionalProperties, false, t.name);
    assert.deepEqual([...p.required].sort(), Object.keys(p.properties).sort(), t.name);
    assert.deepEqual(p.properties.role.enum, [AM, LA], t.name);
  }
});

test('data: every assertion has evidence and the evidence labels', () => {
  for (const a of ASSERTIONS) {
    assert.ok(EVIDENCE[a.evidence], a.id);
    assert.deepEqual(a.labels, EVIDENCE[a.evidence].labels, a.id);
  }
  assert.equal(new Set(ASSERTIONS.map((a) => a.id)).size, ASSERTIONS.length);
});

test('governance: unknown role is rejected, never defaulted', async () => {
  await assert.rejects(() => run('query_facts', { role: 'admin', property: 'P01', metric: 'occupancy', ...at }), /role/);
});

test('as-of: loan maturity follows the lender letter now, and the old date as known on 1 Sep', async () => {
  const now = (await run('query_facts', { role: AM, property: 'Mirage Works', metric: 'loan_maturity', ...at })).result.rows[0];
  assert.equal(now.value, '2027-06-30');
  assert.equal(now.fact_id, 'F-P04-MAT-X');
  assert.equal(now.status, 'conflicted');
  assert.equal(now.conflicts[0].fact_id, 'F-P04-MAT-M');
  const before = (await run('query_facts', { role: AM, property: 'P04', metric: 'loan_maturity', valid_at: null, known_at: '2026-09-01' })).result.rows[0];
  assert.equal(before.value, '2026-12-31');
  assert.equal(before.status, 'verified');
  // Known after the letter but asked about a date before it took effect: still the old maturity.
  const validBefore = (await run('query_facts', { role: AM, property: 'P04', metric: 'loan_maturity', valid_at: '2026-08-01', known_at: null })).result.rows[0];
  assert.equal(validBefore.value, '2026-12-31');
});

test('as-of: a corrected rent roll replaces the first report, but not for what we knew before the fix', async () => {
  const q = (known) => run('query_facts', { role: LA, property: 'Fable Commons', metric: 'occupancy', valid_at: '2026-09-10', known_at: known });
  const early = (await q('2026-09-10')).result.rows[0];
  assert.equal(early.value, 91.2);
  const later = (await q(null)).result.rows[0];
  assert.equal(later.value, 86.9);
  assert.equal(later.corrected_from[0].value, '91.2%');
  const hist = await run('fact_history', { role: LA, property: 'P03', metric: 'occupancy' });
  const aug = hist.ui.points.find((p) => p.valid_from === '31 Aug 2026');
  assert.equal(aug.display, '86.9%');
  assert.equal(aug.corrected_from[0].fact_id, 'F-P03-OCC-2608');
  assert.ok(hist.citations.some((c) => c.id === 'DOC-105'));
});

test('as-of: future valid time reads next year\'s insurance premium; stale figures are flagged', async () => {
  const ins = (await run('query_facts', { role: AM, property: 'Nimbus Row', metric: 'insurance_premium', valid_at: '2027-01-01', known_at: null })).result.rows[0];
  assert.equal(ins.value, 212000);
  assert.equal(ins.evidence_id, 'DOC-102');
  const stale = (await run('query_facts', { role: AM, property: 'Ember Terrace', metric: 'noi_t12', ...at })).result.rows[0];
  assert.equal(stale.status, 'stale');
});

test('governance: a leasing agent cannot read financial or debt facts', async () => {
  const r = await run('query_facts', { role: LA, property: 'P04', metric: 'noi_t12', ...at });
  assert.equal(r.result.rows[0].status, 'permission_restricted');
  assert.equal(r.result.rows[0].value, null);
  assert.deepEqual(r.citations, []);
  assert.doesNotMatch(JSON.stringify(r), /1310000|1,310,000/);
  const brief = await run('get_property_brief', { role: LA, property: 'Mirage Works', ...at });
  assert.doesNotMatch(JSON.stringify(brief), /F-P04-(MAT|DSCR|NOI|OPEX)|2027-06-30|1\.06x|DOC-101/);
  assert.ok(brief.ui.facts.some((f) => f.metric === 'loan_maturity' && f.status === 'permission_restricted'));
});

test('governance: resolve then authorize, never a lower-authority fallback (anchor lease expiry)', async () => {
  const la = await run('list_leases', { role: LA, property: null, within_days: 180, ...at });
  const anchor = la.result.unavailable.find((l) => l.lease_id === 'L-0601');
  assert.equal(anchor.expiry_status, 'unavailable');
  assert.ok(!la.result.rows.some((l) => l.lease_id === 'L-0601'));
  // The Yardi date (31 Jan 2027) is visible to leasing but is lower authority: it must not leak.
  assert.doesNotMatch(JSON.stringify(la), /2027-01-31"[^}]*L-0601|F-L-0601-EXP-Y/);
  const am = await run('list_leases', { role: AM, property: 'Sprocket Exchange', within_days: 3650, ...at });
  const row = am.result.rows.find((l) => l.lease_id === 'L-0601');
  assert.equal(row.expiry, '2031-01-31');
  assert.equal(row.expiry_status, 'conflicted');
});

test('risks: ranked with managers, drivers and citations; restricted for leasing agents', async () => {
  const r = await run('list_risks', { role: AM, ...at, limit: 5 });
  assert.deepEqual(r.result.rows.map((x) => x.name), ['Mirage Works', 'Fable Commons', 'Tinsel Point', 'Quill Yards', 'Nimbus Row']);
  for (const row of r.result.rows) {
    assert.ok(row.asset_manager && row.property_manager);
    assert.ok(row.drivers.every((d) => d.fact_ids.length > 0));
  }
  assert.ok(r.citations.length >= 5);
  assert.equal(r.ui.kind, 'risks');
  // What we knew on 1 Sep: Mirage's loan still matured in December, so its debt driver was larger.
  const sep = await run('list_risks', { role: AM, valid_at: null, known_at: '2026-09-01', limit: 1 });
  assert.match(sep.result.rows[0].drivers.find((d) => d.driver === 'debt').display, /31 Dec 2026/);
  const ember = (await run('list_risks', { role: AM, ...at, limit: 10 })).result.rows.find((x) => x.id === 'P10');
  assert.match(ember.flags.join(' '), /stale/);
  const la = await run('list_risks', { role: LA, ...at, limit: null });
  assert.equal(la.result.status, 'permission_restricted');
  assert.deepEqual(la.result.rows, []);
  assert.equal(la.ui.kind, 'restricted');
});

test('documents: quoted results with ids, hidden documents counted not named, honest no-evidence', async () => {
  const am = await run('search_documents', { role: AM, query: 'roof replacement board decision', property: null });
  assert.ok(am.result.results.some((r) => r.doc_id === 'DOC-103'));
  assert.ok(am.citations.every((c) => c.id && c.quote));
  const la = await run('search_documents', { role: LA, query: 'roof replacement board decision', property: null });
  assert.ok(!la.result.results.some((r) => r.doc_id === 'DOC-103'));
  assert.ok(la.result.hidden_matches >= 1);
  assert.doesNotMatch(JSON.stringify(la), /DOC-103|Board meeting/);
  const none = await run('search_documents', { role: AM, query: 'parking revenue', property: 'Tinsel Point' });
  assert.equal(none.result.status, 'no_evidence');
  assert.deepEqual(none.citations, []);
});

test('every released value carries a citation', async () => {
  for (const metric of ['occupancy', 'delinquency', 'in_place_rent', 'units', 'noi_t12', 'loan_maturity', 'dscr']) {
    const r = await run('query_facts', { role: AM, property: 'all', metric, ...at });
    for (const row of r.result.rows) if (row.value !== null) assert.ok(r.citations.some((c) => c.id === row.fact_id), `${metric} ${row.property}`);
  }
  const missing = await run('get_property_brief', { role: AM, property: 'Nowhere Plaza', ...at });
  assert.equal(missing.result.status, 'no_evidence');
});
