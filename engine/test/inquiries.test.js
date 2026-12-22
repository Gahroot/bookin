import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHandler, validateLead } from '../src/api.js';
import { storeInquiry, deliverDue, inquiryStatus, retryInquiries, run, backoffMs, tribunalConfig, createDeliverer, PARTIAL_DELAY_MS, MAX_ATTEMPTS } from '../src/inquiries.js';
import { inquiryLine } from '../src/jobs/report.js';
import { memDb } from './helpers.js';
import { fakeTribunal } from './fake-tribunal.js';

const quiet = { log() {}, error() {} };
const ID = '3f8a4c1e-5b7d-4f2a-9c3e-1a2b3c4d5e6f';
const first = { source: 'youtube', medium: 'video', campaign: 'ops-build', content: 'pkg_42', term: 'ai ops', referrer: 'www.youtube.com', landing: '/', ts: '2026-12-20T10:00:00.000Z' };
const last = { ...first, medium: 'short', content: 'pkg_43', landing: '/book', ts: '2026-12-21T10:00:00.000Z' };
const form = (over = {}) => ({ submissionId: ID, stage: 'qualified_form', firstName: 'Ann', email: 'ann@example.com', revenue: '5m+', budget: '25k+', role: 'owner', projectType: 'data-platform', timeline: '1-3-months',
  projectDetails: 'Month-end reporting takes a week', page: '/book', attribution: { first, last }, consent: { sms: false, call: false, textVersion: '2026-12-22' }, ...over });
const parsed = (over) => validateLead(form(over)).value;
const later = (ms, from = new Date()) => new Date(from.getTime() + ms);
async function setup() {
  const db = await memDb(), crm = await fakeTribunal();
  const go = (now = new Date(), env = crm.env) => deliverDue({ db, env, log: quiet, now: () => now });
  return { db, crm, go, row: async () => (await db.query('SELECT * FROM inquiries')).rows[0] };
}

test('a finished form is stored, signed and delivered once with full first and last touch', async () => {
  const { db, crm, go } = await setup();
  try {
    assert.deepEqual(await storeInquiry(db, parsed()), { duplicate: false, changed: true });
    assert.equal((await go()).delivered, 1);
    assert.equal((await go()).delivered, 0);
    const got = crm.inquiries.get(ID);
    assert.deepEqual(got.attribution.first, { source: 'youtube', medium: 'video', campaign: 'ops-build', content: 'pkg_42', term: 'aiops', referrer_host: 'www.youtube.com', landing_path: '/', at: first.ts });
    assert.equal(got.attribution.last.content, 'pkg_43');
    assert.equal(got.answers.role, 'owner');
    assert.equal(got.answers.project_details, 'Month-end reporting takes a week');
    assert.equal((await db.query('SELECT payload FROM inquiries')).rows[0].payload.answers.role, 'owner');
    assert.equal(got.test, false);
  } finally { await crm.close(); }
});

test('CRM down then recovered: nothing is lost, failure is visible, delivery resumes', async () => {
  const { db, crm, go, row } = await setup();
  try {
    crm.state.down = true;
    await storeInquiry(db, parsed());
    assert.equal((await go()).retrying, 1);
    assert.equal((await row()).last_error, 'http_503');
    const st = await inquiryStatus(db, crm.env);
    assert.equal(st.state, 'failing');
    assert.deepEqual(st.errors, { http_503: 1 });
    assert.match(inquiryLine(st), /NO, some are failing.*http_503: 1/);
    crm.state.down = false;
    assert.equal((await go()).delivered, 0, 'waits for the backoff');
    await db.query("UPDATE inquiries SET next_attempt_at = now() - interval '1 minute'");
    assert.equal((await go()).delivered, 1);
    assert.equal((await inquiryStatus(db, crm.env)).state, 'ok');
    assert.equal(crm.inquiries.size, 1);
  } finally { await crm.close(); }
});

test('duplicate submit makes one inquiry and one delivery; changed answers update the same one', async () => {
  const { db, crm, go } = await setup();
  try {
    await Promise.all([storeInquiry(db, parsed()), storeInquiry(db, parsed())]);
    assert.deepEqual(await storeInquiry(db, parsed()), { duplicate: true, changed: false });
    await go();
    assert.equal(crm.inquiries.get(ID).deliveries, 1);
    assert.equal((await storeInquiry(db, parsed({ timeline: 'asap' }))).changed, true);
    await go();
    assert.equal(crm.inquiries.size, 1);
    assert.equal(crm.inquiries.get(ID).answers.timeline, 'asap');
  } finally { await crm.close(); }
});

test('partial: waits for the visitor, still reaches the CRM, and never overwrites a finished form', async () => {
  const { db, crm, go, row } = await setup();
  const partial = { stage: 'partial', budget: '', role: '', revenue: '' };
  try {
    await storeInquiry(db, parsed(partial));
    assert.equal((await go()).delivered, 0);
    const t = later(PARTIAL_DELAY_MS + 1000);
    assert.equal((await deliverDue({ db, env: crm.env, log: quiet, now: () => t })).retrying, 1); // clock is ahead of the fake's
    await db.query("UPDATE inquiries SET next_attempt_at = now() - interval '1 minute'");
    assert.equal((await go()).delivered, 1);
    assert.equal(crm.inquiries.get(ID).stage, 'partial');
    assert.equal((await storeInquiry(db, parsed())).changed, true);
    assert.equal((await storeInquiry(db, parsed(partial))).changed, false, 'late partial is ignored');
    await go();
    assert.equal(crm.inquiries.get(ID).stage, 'qualified_form');
    assert.equal((await row()).qualified, true);
  } finally { await crm.close(); }
});

test('unqualified people reach the CRM too, marked with the reasons', async () => {
  const { db, crm, go, row } = await setup();
  try {
    await storeInquiry(db, parsed({ budget: 'under-10k' }));
    await go();
    assert.equal(crm.inquiries.get(ID).answers.budget, 'under-10k');
    assert.deepEqual([(await row()).qualified, (await row()).qualify_reason], [false, 'budget_below_minimum']);
  } finally { await crm.close(); }
});

test('no consent unless ticked, with a phone number and a wording version', async () => {
  const consent = (over) => { const c = parsed(over).consent; return [c.sms, c.call]; };
  const phone = '555-010-0000', textVersion = '2026-12-22';
  assert.deepEqual(consent({}), [false, false]);
  assert.deepEqual(consent({ consent: undefined, phone }), [false, false]);
  assert.deepEqual(consent({ consent: { sms: 'true', call: 1, textVersion }, phone }), [false, false]);
  assert.deepEqual(consent({ consent: { sms: true, call: true, textVersion } }), [false, false], 'no phone');
  assert.deepEqual(consent({ consent: { sms: true, call: true }, phone }), [false, false], 'no wording version');
  assert.deepEqual(consent({ consent: { sms: true, call: false, textVersion }, phone }), [true, false]);
});

test('dead letter on a refused body or after the last attempt; alert once; retry brings it back', async () => {
  const { db, crm, go, row } = await setup();
  try {
    crm.state.status = 422;
    await storeInquiry(db, parsed());
    assert.equal((await go()).dead, 1);
    assert.equal((await go(later(86400_000))).dead, 0, 'dead letters are not resent on their own');
    const alerts = [];
    const job = () => run({ db, env: { ...crm.env, GITHUB_TOKEN: 't' }, log: quiet, alert: async (a) => alerts.push(a) });
    await job(); await job();
    assert.equal(alerts.length, 1);
    assert.ok(!JSON.stringify(alerts).includes('ann@'));
    crm.state.status = 0;
    assert.equal(await retryInquiries(db), 1);
    assert.equal((await go()).delivered, 1);
    crm.state.status = 401;
    await storeInquiry(db, parsed({ timeline: 'asap' }));
    assert.equal((await go()).retrying, 1, 'a wrong key can be fixed, so it is retried');
    await db.query(`UPDATE inquiries SET attempts = ${MAX_ATTEMPTS - 1}, next_attempt_at = now() - interval '1 minute'`);
    assert.equal((await go()).dead, 1);
    assert.equal((await row()).status, 'dead');
  } finally { await crm.close(); }
});

test('an answer that changes while a delivery is in flight is sent again, not lost', async () => {
  const { db, crm, go } = await setup();
  try {
    await storeInquiry(db, parsed());
    const fetchImpl = async (...a) => { await storeInquiry(db, parsed({ timeline: 'asap' })); return fetch(...a); };
    await deliverDue({ db, env: crm.env, log: quiet, fetchImpl });
    assert.equal((await go()).delivered, 1);
    assert.equal(crm.inquiries.get(ID).answers.timeline, 'asap');
  } finally { await crm.close(); }
});

test('not connected: inquiries wait, status says so, and only TLS or localhost is accepted', async () => {
  const { db, crm, go } = await setup();
  try {
    await storeInquiry(db, parsed());
    assert.equal((await go(new Date(), {})).configured, false);
    assert.equal((await inquiryStatus(db, {})).state, 'not_configured');
    assert.equal((await go()).delivered, 1);
    assert.equal(tribunalConfig({ ...crm.env, TRIBUNAL_BASE_URL: 'http://crm.example.com' }), null);
    assert.ok(backoffMs(1, () => 0.5) === 60_000 && backoffMs(15, () => 0.5) === 6 * 3_600_000);
  } finally { await crm.close(); }
});

test('HTTP: stored before success, 500 when storage fails, admin status, retry and conversions', async () => {
  const { db, crm } = await setup();
  const logs = [];
  const log = { log: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')) };
  const deliverer = createDeliverer({ db, env: crm.env, log });
  const broken = { query: async () => { throw new Error('ann@example.com database is down'); } };
  const start = async (d) => {
    const s = http.createServer(createHandler({ db: d, env: crm.env, deliverer, log, adminToken: 'a', siteSecret: 's', codexStatus: async () => ({}) }));
    await new Promise((r) => s.listen(0, r));
    return { url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise((r) => s.close(r)) };
  };
  const ok = await start(db), bad = await start(broken);
  const send = (u, b, h = { 'x-site-secret': 's' }) => fetch(u, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) });
  const admin = { headers: { authorization: 'Bearer a' } };
  try {
    assert.equal((await send(`${bad.url}/api/lead`, form())).status, 500);
    assert.equal((await (await send(`${ok.url}/api/lead`, form({ website: 'spam' }))).json()).stored, false);
    assert.equal((await (await send(`${ok.url}/api/lead`, form())).json()).stored, true);
    await deliverer.kick();
    assert.equal(crm.inquiries.size, 1);
    assert.equal((await (await fetch(`${ok.url}/api/admin/status`, admin)).json()).inquiries.delivered, 1);
    assert.equal((await fetch(`${ok.url}/api/admin/inquiries/retry`, { method: 'POST' })).status, 401);
    assert.equal((await fetch(`${ok.url}/api/admin/inquiries/retry`, { method: 'POST', ...admin })).status, 202);
    const ev = { path: '/book', utm_source: 'youtube', utm_medium: 'video', utm_campaign: 'ops-build', utm_content: 'pkg_42' };
    for (const type of ['landing', 'landing', 'form_complete', 'booking_complete']) assert.equal((await send(`${ok.url}/api/event`, { ...ev, type })).status, 204);
    await send(`${ok.url}/api/event`, { ...ev, type: 'landing', utm_content: 'someone@example.com' });
    const { items } = await (await fetch(`${ok.url}/api/admin/conversions?since=2020-01-01`, admin)).json();
    assert.equal(items.find((i) => i.type === 'landing' && i.content === 'pkg_42').count, 2);
    assert.equal(items.find((i) => i.type === 'booking_complete').campaign, 'ops-build');
    assert.ok(!JSON.stringify(items).includes('example.com'));
    assert.ok(!logs.join('\n').includes('example.com'), 'no personal details in logs');
  } finally { await ok.close(); await bad.close(); await crm.close(); }
});

test('role is its own answer: every option passes, partials omit it, undisclosed revenue still qualifies', async () => {
  const { toContract } = await import('../src/inquiries.js');
  for (const role of ['owner', 'executive', 'manager', 'other']) assert.equal(toContract(parsed({ role })).answers.role, role);
  assert.ok(!('role' in toContract(parsed({ stage: 'partial', role: '' })).answers));
  const v = parsed({ revenue: 'not-shared' });
  assert.equal(v.qualified, true);
  assert.equal(toContract(v).answers.revenue, 'not-shared');
});
