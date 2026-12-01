import test from 'node:test';
import assert from 'node:assert/strict';
import demo, { LIBRARY, searchMeetings, resolveRef, footnote, fmtDate, stem } from '../src/demos/meeting-memory.js';

const tool = (name) => demo.tools.find((t) => t.name === name);
const secs = (t) => { const [m, s] = t.split(':').map(Number); return m * 60 + s; };

test('meeting-memory: library is consistent (people, speakers, timestamps, refs)', () => {
  const names = new Set(LIBRARY.people.map((p) => p.name));
  assert.ok(LIBRARY.meetings.length >= 10 && LIBRARY.meetings.length <= 14);
  assert.deepEqual(new Set(LIBRARY.meetings.map((m) => m.kind)), new Set(['client', 'internal', 'sales', 'vendor']));
  const ids = new Set();
  let prev = '';
  for (const m of LIBRARY.meetings) {
    assert.ok(!ids.has(m.id), m.id); ids.add(m.id);
    assert.ok(m.date >= prev, `${m.id} out of date order`); prev = m.date;
    assert.ok(m.date <= LIBRARY.today);
    for (const p of m.participants) assert.ok(names.has(p), `${m.id}: unknown participant ${p}`);
    let last = -1;
    for (const s of m.segments) {
      assert.ok(m.participants.includes(s.speaker), `${m.id}@${s.t}: ${s.speaker} not a participant`);
      assert.ok(secs(s.t) > last && secs(s.t) < m.minutes * 60, `${m.id}@${s.t} out of order or past the end`);
      last = secs(s.t);
    }
  }
  for (const a of LIBRARY.actionItems) {
    assert.ok(names.has(a.owner), a.id);
    for (const ref of [a.source, ...a.updates.map((u) => u.ref)]) assert.ok(resolveRef(ref), `${a.id}: bad ref ${ref}`);
  }
});

test('meeting-memory: tools are strict JSON schemas', () => {
  for (const t of demo.tools) {
    assert.equal(t.parameters.additionalProperties, false, t.name);
    assert.deepEqual([...t.parameters.required].sort(), Object.keys(t.parameters.properties).sort(), t.name);
    assert.equal(typeof t.label(Object.fromEntries(Object.keys(t.parameters.properties).map((k) => [k, null]))), 'string');
  }
  assert.ok(demo.instructions.includes('search_meetings'));
});

test('meeting-memory: search finds the promised launch date and its later change, oldest first', async () => {
  const { result, ui, citations } = await tool('search_meetings').run({ query: 'launch date online booking promised', person: null, client: 'Harbor Dental', kind: null, from: null, to: null, limit: null });
  const refs = result.hits.map((h) => h.ref);
  assert.ok(refs.includes('harbor-kickoff-1019@11:20'), 'original promise');
  assert.ok(refs.includes('harbor-checkin-1112@01:30'), 'change told to the client');
  assert.ok(refs.includes('standup-1110@03:40'), 'internal decision (standup tied to Harbor)');
  assert.ok(refs.indexOf('harbor-kickoff-1019@11:20') < refs.indexOf('harbor-checkin-1112@01:30'));
  assert.equal(ui.kind, 'search');
  assert.equal(citations.length, result.hits.length);
  assert.match(citations[0].id, /^[a-z0-9-]+@\d\d:\d\d$/);
  assert.ok(result.hits[0].cite.includes(' · '));
});

test('meeting-memory: recurring client concerns in November are counted across meetings', () => {
  const r = searchMeetings({ query: 'client concerns', kind: 'client', from: '2026-11-01', to: '2026-11-30' });
  const topics = Object.fromEntries(r.topics.map((t) => [t.topic, t.meetings]));
  assert.ok(topics['online booking'] >= 2 && topics['ad spend'] >= 2, JSON.stringify(r.topics));
  assert.ok(r.hits.every((h) => h.kind === 'client'));
});

test('meeting-memory: nothing found says so', async () => {
  const { result } = await tool('search_meetings').run({ query: 'pizza oven warranty', person: null, client: null, kind: null, from: null, to: null, limit: null });
  assert.equal(result.hits.length, 0);
  assert.match(result.note, /No moments matched/);
});

test('meeting-memory: Maria\'s open action items, with overdue flag and source refs', async () => {
  const { result, ui } = await tool('list_action_items').run({ owner: 'Maria', client: null, status: 'open' });
  assert.deepEqual(result.items.map((i) => i.id), ['A12', 'A15', 'A17']);
  assert.equal(result.items.find((i) => i.id === 'A17').overdue, true);
  assert.equal(ui.kind, 'actions');
  assert.ok(ui.items.every((i) => resolveRef(i.source)));
});

test('meeting-memory: get_meeting, find_people and list_meetings', async () => {
  const g = await tool('get_meeting').run({ id: 'harbor-call-1119@04:30' });
  assert.equal(g.result.weekday, 'Thursday');
  assert.equal(g.ui.kind, 'meeting');
  assert.ok(g.result.actionItems.some((a) => a.id === 'A17'));
  assert.ok((await tool('get_meeting').run({ id: 'nope' })).result.error);
  const p = await tool('find_people').run({ query: 'harbor' });
  assert.deepEqual(p.result.people.map((x) => x.name), ['Elena Voss', 'Mark Tan']);
  const l = await tool('list_meetings').run({ client: 'Harbor', kind: 'client', person: null, from: null, to: null });
  assert.equal(l.result.meetings[0].id, 'harbor-call-1119');
});

test('meeting-memory: findings and exports number valid citations and drop unknown ones', async () => {
  const f = footnote('Launch moved [harbor-checkin-1112@01:30]. Promised first [harbor-kickoff-1019@11:20, harbor-checkin-1112@01:30, made-up@00:01].');
  assert.equal(f.text, 'Launch moved [1]. Promised first [2][1].');
  assert.deepEqual(f.invalid, ['made-up@00:01']);
  const e = await tool('export_document').run({ title: 'Recap: Harbor Dental call, 19 Nov', format: 'email', body: 'Thanks for the call [harbor-call-1119@01:00].' });
  assert.equal(e.ui.kind, 'document');
  assert.equal(e.ui.filename, 'recap-harbor-dental-call-19-nov.md');
  assert.equal(e.ui.sources[0].speaker, 'Maria Chen');
  const bad = await tool('save_finding').run({ title: 'x', body: 'no refs here' });
  assert.equal(bad.result.saved, false);
  const ok = await tool('save_finding').run({ title: 'Booking slipped', body: 'Moved to 7 Dec [harbor-checkin-1112@01:30].' });
  assert.equal(ok.ui.kind, 'finding');
});

test('meeting-memory: helpers', () => {
  assert.equal(fmtDate('2026-11-05'), '5 Nov 2026');
  assert.equal(stem('promised'), 'promis');
  assert.equal(stem('concerns'), 'concern');
});
