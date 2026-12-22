import test from 'node:test';
import assert from 'node:assert/strict';
import frontDesk, { liveWrites } from '../src/demos/front-desk.js';
import { qualify, scoreLead, matchWork, THRESHOLD } from '../src/demos/front-desk/work.js';
import { fetchSlots, pickDays, createBooking, prefillUrl, e164, CAL_API, CAL_USERNAME, CAL_EVENT_SLUG } from '../src/demos/front-desk/cal.js';

const tool = (name) => frontDesk.tools.find((t) => t.name === name);
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const future = new Date(Date.now() + 3 * 86400_000);
future.setUTCHours(15, 0, 0, 0);
const START = future.toISOString();
const person = { first_name: 'Test', last_name: 'Visitor', email: 'test@example.com', phone: '555-010-0000' };

/** Swaps global fetch for the test; records every call. */
async function withFetch(impl, fn) {
  const calls = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => { calls.push({ url: String(url), init }); return impl(String(url), init); };
  try { await fn(calls); } finally { globalThis.fetch = orig; }
}
const slotsBody = () => json({ status: 'success', data: { [START.slice(0, 10)]: [{ start: START }] } });

test('qualify_lead: BANT scoring, threshold and relevant work', () => {
  assert.equal(scoreLead({}).score, 0);
  const full = scoreLead({ budget: '5k-10k', authority: 'owner', need: 'missed calls', timeline: 'asap', interest_level: 'high', pain_points: ['a'] });
  assert.equal(full.score, 25 + 20 + 20 + 15 + 15 + 3);
  assert.equal(scoreLead({ budget: '25k+', authority: 'o', need: 'n', timeline: 'asap', interest_level: 'high', pain_points: ['a', 'b', 'c'] }).score, 100);
  assert.equal(full.qualified, true);
  const soft = scoreLead({ budget: 'not-sure', timeline: 'exploring', need: 'x', interest_level: 'medium' });
  assert.equal(soft.score, 10 + 5 + 20 + 8);
  assert.equal(soft.qualified, false);
  assert.equal(scoreLead({ pain_points: Array(9).fill('p') }).score, 15);
  const r = qualify({ need: 'we miss phone calls after hours', business: 'HVAC company', interest_level: 'unknown', pain_points: [] });
  assert.equal(r.result.qualified, false);
  assert.equal(r.result.threshold, THRESHOLD);
  assert.equal(r.result.relevant_work[0].id, 'ai-receptionist');
  assert.equal(r.result.suggested_project_type, 'ai-agents');
  assert.match(r.result.next_step, /team/);
  assert.equal(r.ui.kind, 'lead');
  assert.equal(r.citations[0].id, 'ai-receptionist');
  assert.equal(matchWork('help my staff learn chatgpt')[0].id, 'chatgpt-workshop');
});

test('cal: slot parsing, day picking and booking request shape (mocked fetch)', async () => {
  let seen;
  const slots = await fetchSlots({ start: '2026-12-02', end: '2026-12-09', tz: 'America/New_York', fetchImpl: async (url, init) => {
    seen = { url, init };
    return json({ status: 'success', data: { '2026-12-03': [{ start: '2026-12-03T19:00:00.000Z' }, { start: 'bad' }], '2026-12-02': [{ start: '2026-12-02T14:00:00.000Z' }, { start: '2026-12-02T22:30:00.000Z' }], '2026-12-04': 'x' } });
  } });
  const u = new URL(seen.url);
  assert.equal(`${u.origin}${u.pathname}`, `${CAL_API}/slots`);
  assert.equal(u.searchParams.get('username'), CAL_USERNAME);
  assert.equal(u.searchParams.get('eventTypeSlug'), CAL_EVENT_SLUG);
  assert.equal(u.searchParams.get('timeZone'), 'America/New_York');
  assert.equal(seen.init.headers['cal-api-version'], '2024-09-04');
  assert.deepEqual(Object.keys(slots).sort(), ['2026-12-02', '2026-12-03']);
  assert.equal(slots['2026-12-03'].length, 1);
  const days = pickDays(slots, { tz: 'America/New_York', part: 'morning' });
  assert.deepEqual(days.map((d) => d.date), ['2026-12-02']);
  assert.equal(days[0].slots.length, 1);
  assert.equal(pickDays(slots, { tz: 'America/New_York' }).length, 2);
  await assert.rejects(fetchSlots({ start: 'a', end: 'b', tz: 'UTC', fetchImpl: async () => json({}, 500) }), /Calendar unavailable/);

  let sent;
  const ok = await createBooking({ name: 'Test Visitor', email: 'test@example.com', phone: '(555) 010-0000', start: START, tz: 'America/Chicago', notes: 'n' }, async (url, init) => {
    sent = { url, init, body: JSON.parse(init.body) };
    return json({ status: 'success', data: { uid: 'u1', start: START, meetingUrl: 'https://meet.example/x' } });
  });
  assert.equal(sent.url, `${CAL_API}/bookings`);
  assert.equal(sent.init.method, 'POST');
  assert.equal(sent.init.headers['cal-api-version'], '2026-02-25');
  assert.equal(sent.body.start, START);
  assert.equal(sent.body.username, CAL_USERNAME);
  assert.equal(sent.body.eventTypeSlug, CAL_EVENT_SLUG);
  assert.deepEqual(sent.body.attendee, { name: 'Test Visitor', email: 'test@example.com', timeZone: 'America/Chicago', phoneNumber: '+15550100000', language: 'en' });
  assert.deepEqual(ok, { ok: true, uid: 'u1', start: START, meetingUrl: 'https://meet.example/x' });
  const bad = await createBooking({ name: 'a', email: 'b', phone: '1', start: START, tz: 'UTC' }, async () => json({ status: 'error', error: { message: 'slot taken' } }, 400));
  assert.deepEqual(bad, { ok: false, error: 'slot taken' });
  assert.equal(e164('+44 20 7946 0000'), '+442079460000');
  assert.match(prefillUrl({ name: 'A B', start: START, tz: 'UTC' }), /name=A\+B.*slot=/);
});

test('liveWrites only in production or with DEMO_LIVE_WRITES=true', () => {
  assert.equal(liveWrites({}), false);
  assert.equal(liveWrites({ NODE_ENV: 'development', DEMO_LIVE_WRITES: '1' }), false);
  assert.equal(liveWrites({ NODE_ENV: 'production' }), true);
  assert.equal(liveWrites({ DEMO_LIVE_WRITES: 'true' }), true);
});

const leadArgs = { ...person, company_name: null, business_type: 'services', revenue: 'not-shared', project_type: 'ai-agents', timeline: 'asap', budget: 'not-sure', summary: 's', consent: true };

test('save_lead: refuses without consent, simulated (no fetch) in dev, posts to /api/lead when live', async () => {
  await withFetch(async () => json({ ok: true }), async (calls) => {
    assert.equal((await tool('save_lead').run({ ...leadArgs, consent: false }, { env: { NODE_ENV: 'production' } })).result.saved, false);
    assert.match((await tool('save_lead').run({ ...leadArgs, email: 'nope' }, { env: {} })).result.error, /email/);
    const sim = await tool('save_lead').run(leadArgs, { env: { NODE_ENV: 'development' } });
    assert.deepEqual([sim.result.saved, sim.result.simulated], [false, true]);
    assert.equal(calls.length, 0);
    const live = await tool('save_lead').run(leadArgs, { env: { DEMO_LIVE_WRITES: 'true', SITE_URL: 'https://example.test/' } });
    assert.equal(live.result.saved, true);
    assert.match(live.result.submission_id, /^[0-9a-f-]{36}$/);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://example.test/api/lead');
    const body = JSON.parse(calls[0].init.body);
    assert.equal(body.email, 'test@example.com');
    assert.equal(body.page, '/demos/front-desk');
  });
});

const bookArgs = { ...person, budget: '25k+', role: 'owner', need: 'we miss calls after hours', submission_id: null, start: START, time_zone: 'America/New_York', notes: 'n', confirmed: true };

test('book_call: refuses without confirmation, simulated without a booking request in dev', async () => {
  await withFetch(async () => slotsBody(), async (calls) => {
    const no = await tool('book_call').run({ ...bookArgs, confirmed: false }, { env: { NODE_ENV: 'production' } });
    assert.equal(no.result.booked, false);
    assert.match(no.result.error, /Not confirmed/);
    assert.equal(calls.length, 0);
    const past = await tool('book_call').run({ ...bookArgs, start: '2020-01-01T15:00:00.000Z' }, { env: {} });
    assert.match(past.result.error, /future/);
    const sim = await tool('book_call').run(bookArgs, { env: {} });
    assert.deepEqual([sim.result.booked, sim.result.simulated], [false, true]);
    assert.equal(sim.ui.kind, 'booking');
    assert.equal(sim.ui.status, 'simulated');
    assert.ok(calls.every((c) => c.url.startsWith(`${CAL_API}/slots`)), 'only availability reads in demo mode');
  });
});

test('book_call: books on Cal.com when live writes are on; rejects a slot that is no longer open', async () => {
  await withFetch(async (url) => (url.startsWith(`${CAL_API}/bookings`) ? json({ status: 'success', data: { uid: 'u', meetingUrl: 'https://meet.example/y' } }) : slotsBody()), async (calls) => {
    const r = await tool('book_call').run(bookArgs, { env: { DEMO_LIVE_WRITES: 'true' } });
    assert.equal(r.result.booked, true);
    assert.equal(r.ui.status, 'booked');
    assert.equal(r.ui.meetingUrl, 'https://meet.example/y');
    assert.equal(calls.filter((c) => c.url === `${CAL_API}/bookings`).length, 1);
  });
  await withFetch(async () => json({ status: 'success', data: {} }), async (calls) => {
    const r = await tool('book_call').run(bookArgs, { env: { NODE_ENV: 'production' } });
    assert.match(r.result.error, /no longer open/);
    assert.ok(calls.every((c) => !c.url.includes('/bookings')));
  });
});

test('calendar is closed to visitors who are not a fit, before any calendar request', async () => {
  await withFetch(async () => slotsBody(), async (calls) => {
    for (const over of [{ budget: '10k-25k' }, { budget: 'not-sure' }, { role: 'manager' }, { need: null }]) {
      assert.equal((await tool('book_call').run({ ...bookArgs, ...over }, { env: { NODE_ENV: 'production' } })).result.booked, false);
      const seen = await tool('check_availability').run({ ...bookArgs, part_of_day: 'any', ...over });
      assert.equal(seen.result.available, false);
      assert.equal(seen.ui, undefined);
    }
    assert.equal(calls.length, 0);
  });
  const full = { budget: '25k+', role: 'owner', authority: 'owner', need: 'we miss calls after hours', timeline: 'asap', interest_level: 'high', pain_points: [] };
  assert.equal(qualify(full).result.qualified, true);
  assert.match(qualify({ ...full, budget: '5k-10k' }).result.next_step, /without naming a minimum/);
});

test('book_call: works without a phone and links the booking to the saved inquiry', async () => {
  const id = '11111111-1111-4111-8111-111111111111';
  await withFetch(async (url) => (url.startsWith(`${CAL_API}/bookings`) ? json({ status: 'success', data: { uid: 'u' } }) : slotsBody()), async (calls) => {
    const r = await tool('book_call').run({ ...bookArgs, phone: null, submission_id: id }, { env: { DEMO_LIVE_WRITES: 'true' } });
    assert.equal(r.result.booked, true);
    const sent = JSON.parse(calls.find((c) => c.url.endsWith('/bookings')).init.body);
    assert.equal(sent.metadata.submission_id, id);
    assert.ok(!('phoneNumber' in sent.attendee));
  });
});

test('matchWork: a second idea needs more than one stray keyword', () => {
  const ids = matchWork('HVAC company; missed incoming calls while technicians are out on jobs; wants an AI receptionist; ServiceTitan; callers have questions').map((w) => w.id);
  assert.deepEqual(ids, ['ai-receptionist']);
  assert.equal(matchWork('our spreadsheet crm is scattered across inbox and excel, and we miss calls and follow up late on leads').length, 2);
});

test('qualify_lead: identical details twice in one reply do not stack a second card', async () => {
  const ctx = {};
  const args = { need: 'missed calls', business: 'HVAC', interest_level: 'high', pain_points: [] };
  const first = await tool('qualify_lead').run(args, ctx);
  assert.equal(first.ui.kind, 'lead');
  const again = await tool('qualify_lead').run({ ...args }, ctx);
  assert.equal(again.ui, undefined);
  assert.equal(again.result.unchanged, true);
  assert.equal((await tool('qualify_lead').run({ ...args, budget: 'not-sure' }, ctx)).ui.kind, 'lead');
});
