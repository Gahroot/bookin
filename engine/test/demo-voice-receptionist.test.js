import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHandler } from '../src/api.js';
import demo, { availability, buildHandoff, parseSlot, scoreUrgency, searchListings, VOICE_SESSION } from '../src/demos/voice-receptionist.js';
import { LISTINGS } from '../src/demos/voice-receptionist/data.js';

const quiet = { log() {}, error() {} };
const tool = (name) => [...demo.tools, ...demo.voice.tools].find((t) => t.name === name);
const jwt = (expSec) => `x.${Buffer.from(JSON.stringify({ exp: expSec })).toString('base64url')}.y`;
async function codexHome() {
  const dir = await mkdtemp(path.join(tmpdir(), 'codex-home-'));
  await writeFile(path.join(dir, 'auth.json'), JSON.stringify({ auth_mode: 'chatgpt', tokens: { access_token: jwt(Math.floor(Date.now() / 1000) + 5 * 86400), account_id: 'acct' } }));
  return dir;
}

/** Walks every JSON schema node: strict mode needs all properties required and no extras. */
function assertStrict(schema, where) {
  if (schema.type === 'object' || (Array.isArray(schema.type) && schema.type.includes('object'))) {
    assert.equal(schema.additionalProperties, false, where);
    assert.deepEqual([...schema.required].sort(), Object.keys(schema.properties).sort(), where);
    for (const [k, v] of Object.entries(schema.properties)) assertStrict(v, `${where}.${k}`);
  }
  if (schema.items) assertStrict(schema.items, `${where}[]`);
  if (schema.enum && Array.isArray(schema.type) && schema.type.includes('null')) assert.ok(schema.enum.includes(null), `${where} enum allows null`);
}

test('module: text + voice tools share strict schemas; summarize_call is routable but hidden from the model', () => {
  assert.equal(demo.slug, 'voice-receptionist');
  for (const t of demo.tools) assertStrict(t.parameters, t.name);
  const modelTools = VOICE_SESSION.tools.map((t) => t.name);
  assert.deepEqual(modelTools, demo.tools.map((t) => t.name));
  assert.ok(!modelTools.includes('summarize_call'));
  assert.ok(demo.voice.tools.some((t) => t.name === 'summarize_call'));
  assert.equal(VOICE_SESSION.audio.output.voice, demo.voice.voice);
  assert.equal(VOICE_SESSION.audio.input.transcription.model, 'gpt-4o-mini-transcribe');
  assert.equal(VOICE_SESSION.audio.input.turn_detection.type, 'semantic_vad');
  assert.match(demo.voice.instructions, /Always speak English/);
  assert.match(demo.voice.instructions, /fictional/);
});

test('listings: filters, closest-match fallback and synthetic labels', async () => {
  const r = searchListings({ area: 'birch hill', max_price: 700000, min_beds: 3 });
  assert.deepEqual(r.matches.map((l) => l.id), ['HL-101', 'HL-106']);
  const none = searchListings({ max_price: 200000 });
  assert.equal(none.matches.length, 0);
  assert.equal(none.near.length, 2);
  const out = await tool('search_listings').run({ area: null, max_price: null, min_beds: null, property_type: 'condo', keywords: null });
  assert.deepEqual(out.result.listings.map((l) => l.id), ['HL-102', 'HL-105']);
  assert.match(out.result.data, /Synthetic/);
  assert.equal(out.ui.kind, 'listings');
  assert.ok(out.citations.every((c) => /synthetic/.test(c.title)));
  const d = await tool('get_listing').run({ listing_id: 'hl-104' });
  assert.equal(d.result.status, 'Pending, accepting backup offers');
  assert.equal(tool('get_listing').label({ listing_id: 'HL-104' }), 'Pulling up 61 Mill Road…');
  assert.ok((await tool('get_listing').run({ listing_id: 'HL-999' })).result.error);
});

test('calendar: deterministic slots, coming-soon delay, booking only real open slots', async () => {
  const now = new Date('2026-12-01T15:00:00Z');
  const a = availability({ purpose: 'showing', listing_id: 'HL-101', day: null }, now);
  assert.ok(a.slots.length > 0 && a.slots.length <= 4);
  assert.deepEqual(availability({ purpose: 'showing', listing_id: 'HL-101', day: null }, now), a);
  assert.match(a.slots[0].slot_id, /^HL-101\|2026-12-02\|\d{4}$/);
  const soon = availability({ purpose: 'showing', listing_id: 'HL-106', day: 'tomorrow' }, now);
  assert.ok(soon.slots.every((s) => s.slot_id.split('|')[1] >= '2026-12-06'));
  assert.ok(availability({ purpose: 'showing', listing_id: null, day: null }).error);
  assert.equal(availability({ purpose: 'listing_consultation', listing_id: null, day: null }).agent, 'Priya Shah');

  const live = availability({ purpose: 'showing', listing_id: 'HL-102', day: null });
  const booked = await tool('book_appointment').run({ slot_id: live.slots[0].slot_id, caller_name: 'Sam' });
  assert.equal(booked.result.booked, true);
  assert.equal(booked.result.simulated, true);
  assert.match(booked.result.confirmation, /^HL-[0-9A-Z]{1,5}$/);
  assert.equal(booked.result.address, '220 Harbor Street, Unit 4B');
  assert.equal((await tool('book_appointment').run({ slot_id: 'HL-102|2020-01-01|1000', caller_name: 'Sam' })).result.booked, false);
  assert.equal(parseSlot('nonsense'), null);
});

test('handoff: urgency rule, agent routing and the card the agent receives', async () => {
  assert.equal(scoreUrgency({ intent: 'buy', timeline: 'now', pre_approval: 'yes', appointment: {} }).level, 'high');
  assert.equal(scoreUrgency({ intent: 'buy', timeline: '1-3_months', pre_approval: 'no', appointment: null }).level, 'medium');
  assert.equal(scoreUrgency({ intent: 'buy', timeline: '6_plus_months', pre_approval: 'unknown', appointment: null }).level, 'low');
  assert.equal(scoreUrgency({ intent: 'other', timeline: 'unknown', requested_human: true }).level, 'high');

  const slot = availability({ purpose: 'showing', listing_id: 'HL-101', day: null }).slots[0];
  const h = buildHandoff({ caller_name: 'Sam', intent: 'buy', area: 'Birch Hill', budget: 'up to $700k', timeline: 'now', pre_approval: 'yes',
    listing_ids: [], appointment_slot_id: slot.slot_id, requested_human: false, summary: 'Wants a 3-bed.', next_step: 'Confirm Saturday.' });
  assert.equal(h.kind, 'handoff');
  assert.equal(h.urgency.level, 'high');
  assert.equal(h.assigned_agent.name, 'Marcus Bell');
  assert.deepEqual(h.listings.map((l) => l.id), ['HL-101']);
  assert.equal(h.appointment.time, slot.time);
  assert.equal(buildHandoff({ intent: 'sell', timeline: '3-6_months' }).assigned_agent.name, 'Priya Shah');
  assert.equal(buildHandoff({ intent: 'sell' }).pre_approval, 'not_applicable');
  assert.equal(buildHandoff({ intent: 'nonsense', timeline: 'whenever' }).intent, 'unknown');

  const out = await tool('create_handoff').run({ caller_name: null, intent: 'buy', area: 'Harbor Point', budget: null, timeline: '1-3_months',
    pre_approval: 'in_progress', listing_ids: ['HL-102'], appointment_slot_id: null, requested_human: false, summary: 's', next_step: 'n' });
  assert.equal(out.result.sent_to, 'Jordan Reyes');
  assert.equal(out.ui.caller, 'Caller (name not given)');
});

test('summarize_call: empty call needs no model; a transcript goes through create_handoff on Codex', async () => {
  const empty = await tool('summarize_call').run({ transcript: 'Ava: Thanks for calling Harborline Realty.' }, { fetchImpl: () => assert.fail('no model call') });
  assert.equal(empty.ui.kind, 'handoff');
  assert.equal(empty.ui.intent, 'unknown');

  let sent;
  const args = { caller_name: 'Lee', intent: 'sell', area: 'Old Town', budget: null, timeline: '3-6_months', pre_approval: 'not_applicable',
    listing_ids: [], appointment_slot_id: null, requested_human: false, summary: 'Selling in spring.', next_step: 'Priya to call this week.' };
  const fetchImpl = async (url, init) => {
    sent = { url, body: JSON.parse(init.body) };
    const ev = { type: 'response.output_item.done', item: { type: 'function_call', call_id: 'c1', name: 'create_handoff', arguments: JSON.stringify(args) } };
    return new Response(`data: ${JSON.stringify(ev)}\n\n`, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  const r = await tool('summarize_call').run({ transcript: 'Ava: Hi.\nCaller: I want to sell my house in Old Town next spring.' }, { env: { CODEX_HOME: await codexHome() }, fetchImpl });
  assert.equal(sent.url, 'https://chatgpt.com/backend-api/codex/responses');
  assert.equal(sent.body.tools[0].name, 'create_handoff');
  assert.equal(sent.body.tools[0].strict, true);
  assert.match(sent.body.input[0].content, /Old Town/);
  assert.equal(r.ui.assigned_agent.name, 'Priya Shah');
  assert.equal(r.ui.summary, 'Selling in spring.');
});

test('routes: /voice sends the module session (transcription, VAD, voice, tools) and /tool runs the booking', async () => {
  let sent;
  const fetchImpl = async (url, init) => { sent = { url, body: JSON.parse(init.body) }; return new Response('v=0\r\nanswer', { status: 201 }); };
  const server = http.createServer(createHandler({ log: quiet, codexStatus: async () => ({}), demos: { 'voice-receptionist': demo }, fetchImpl, env: { CODEX_HOME: await codexHome() } }));
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const r = await fetch(`${base}/api/demo/voice-receptionist/voice`, { method: 'POST', body: JSON.stringify({ sdp: 'v=0\r\noffer' }) });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'application/sdp');
    const s = sent.body.session;
    assert.equal(s.model, 'gpt-realtime');
    assert.equal(s.audio.output.voice, 'marin');
    assert.equal(s.audio.input.turn_detection.type, 'semantic_vad');
    assert.equal(s.audio.input.transcription.language, 'en');
    assert.deepEqual(s.tools.map((t) => t.name), ['search_listings', 'get_listing', 'check_availability', 'book_appointment', 'create_handoff']);
    assert.ok(s.tools.every((t) => t.type === 'function' && !('run' in t)));
    const slot = availability({ purpose: 'buyer_consultation', listing_id: null, day: null }).slots[0];
    const t = await (await fetch(`${base}/api/demo/voice-receptionist/tool`, { method: 'POST', body: JSON.stringify({ name: 'book_appointment', args: { slot_id: slot.slot_id, caller_name: 'Ana' } }) })).json();
    assert.equal(t.ok, true);
    assert.equal(t.ui.kind, 'appointment');
    assert.equal(t.result.location, 'Phone call');
  } finally { await new Promise((r) => server.close(r)); }
});

test('data: every listing is labeled synthetic-safe (no real-looking contact details)', () => {
  for (const l of LISTINGS) {
    assert.match(l.id, /^HL-\d{3}$/);
    assert.ok(!/\d{3}-\d{3}-\d{4}|@/.test(JSON.stringify(l)));
  }
});

test('handoff treats placeholder area and budget as not shared', () => {
  const h = buildHandoff({ intent: 'sell', area: 'Old Town', budget: 'not discussed', timeline: 'unknown' });
  assert.equal(h.area, 'Old Town');
  assert.equal(h.budget, null);
  assert.equal(buildHandoff({ intent: 'buy', area: 'Unknown', budget: 'up to $650k', timeline: 'now' }).area, null);
});
