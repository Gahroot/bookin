import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHandler } from '../src/api.js';
import { sanitizeItems, createDemoLimits, collapseDouble } from '../src/demos/runtime.js';
import { DEMOS } from '../src/demos/registry.js';

const quiet = { log() {}, error() {} };
const jwt = (expSec) => `x.${Buffer.from(JSON.stringify({ exp: expSec })).toString('base64url')}.y`;
async function codexHome(expSec = Math.floor(Date.now() / 1000) + 5 * 86400) {
  const dir = await mkdtemp(path.join(tmpdir(), 'codex-home-'));
  await writeFile(path.join(dir, 'auth.json'), JSON.stringify({ auth_mode: 'chatgpt', tokens: { access_token: jwt(expSec), account_id: 'acct' } }));
  return dir;
}
const sseBody = (events) => new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(''), { status: 200, headers: { 'content-type': 'text/event-stream' } });
const demo = {
  slug: 'test-demo', title: 'T', instructions: 'be brief',
  tools: [{ name: 'lookup', description: 'd', parameters: { type: 'object', properties: { q: { type: 'string' } }, required: ['q'], additionalProperties: false },
    label: (a) => `Looking up ${a.q}`, run: async ({ q }) => ({ result: { answer: `${q}=42` }, ui: { card: q }, citations: [{ id: 'doc-1', title: 'Doc 1' }, { id: 'doc-1', title: 'Doc 1' }] }) }],
  voice: { instructions: 'v', tools: [] },
};
async function serve(opts) {
  const server = http.createServer(createHandler({ log: quiet, codexStatus: async () => ({}), demos: { 'test-demo': demo }, ...opts }));
  await new Promise((r) => server.listen(0, r));
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}
function parseSse(text) {
  return text.split('\n\n').filter((b) => b.startsWith('event:')).map((b) => {
    const [ev, data] = b.split('\n');
    return { event: ev.slice(7), data: JSON.parse(data.slice(6)) };
  });
}

test('registry: every demo has a slug matching its key, instructions and well-formed tools', () => {
  for (const [k, d] of Object.entries(DEMOS)) {
    assert.equal(d.slug, k);
    assert.ok(d.instructions && d.instructions.length > 10);
    for (const t of [...(d.tools || []), ...((d.voice && d.voice.tools) || [])]) {
      assert.match(t.name, /^[a-z_][a-z0-9_]*$/);
      assert.equal(t.parameters.type, 'object');
      assert.equal(typeof t.run, 'function');
    }
  }
});

test('chat: tool loop streams tool_call/tool_result/ui/text and returns replayable items', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, body, headers: init.headers });
    if (calls.length === 1) return sseBody([{ type: 'response.output_item.done', item: { type: 'function_call', call_id: 'c1', name: 'lookup', arguments: '{"q":"rent"}' } },
      { type: 'response.completed', response: { usage: { input_tokens: 10, output_tokens: 2 } } }]);
    return sseBody([{ type: 'response.output_text.delta', delta: 'Rent is ' }, { type: 'response.output_text.delta', delta: '42.' }, { type: 'response.completed', response: { usage: {} } }]);
  };
  const s = await serve({ fetchImpl, env: { CODEX_HOME: await codexHome() } });
  try {
    const r = await fetch(`${s.base}/api/demo/test-demo/chat`, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://nolangrout.com' }, body: JSON.stringify({ message: 'what is rent?', items: [] }) });
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /event-stream/);
    const evs = parseSse(await r.text());
    const names = evs.map((e) => e.event);
    assert.deepEqual(names.filter((n) => n !== 'usage'), ['meta', 'tool_call', 'tool_result', 'ui', 'text', 'text', 'done']);
    assert.equal(evs.find((e) => e.event === 'tool_call').data.label, 'Looking up rent');
    assert.deepEqual(evs.find((e) => e.event === 'tool_result').data.citations, [{ id: 'doc-1', title: 'Doc 1' }]);
    const items = evs.at(-1).data.items;
    assert.deepEqual(items.map((i) => i.role || i.type), ['user', 'function_call', 'function_call_output', 'assistant']);
    assert.equal(items[3].content, 'Rent is 42.');
    assert.equal(calls[0].url, 'https://chatgpt.com/backend-api/codex/responses');
    assert.equal(calls[0].body.store, false);
    assert.equal(calls[0].body.tools[0].strict, true);
    assert.equal(calls[0].headers['chatgpt-account-id'], 'acct');
    assert.deepEqual(calls[1].body.input.map((i) => i.role || i.type), ['user', 'function_call', 'function_call_output']);
  } finally { await s.close(); }
});

test('chat: Codex usage limit becomes an error event, unknown demo 404, bad origin 403, empty message 400', async () => {
  const fetchImpl = async () => new Response('{"error":{"code":"usage_limit_reached"}}', { status: 429 });
  const s = await serve({ fetchImpl, env: { CODEX_HOME: await codexHome() } });
  try {
    const r = await fetch(`${s.base}/api/demo/test-demo/chat`, { method: 'POST', body: JSON.stringify({ message: 'hi' }) });
    const evs = parseSse(await r.text());
    assert.deepEqual(evs.at(-1), { event: 'error', data: { code: 'usage' } });
    assert.equal((await fetch(`${s.base}/api/demo/nope/chat`, { method: 'POST', body: '{}' })).status, 404);
    assert.equal((await fetch(`${s.base}/api/demo/test-demo/chat`, { method: 'POST', headers: { origin: 'https://evil.com' }, body: '{"message":"x"}' })).status, 403);
    assert.equal((await fetch(`${s.base}/api/demo/test-demo/chat`, { method: 'POST', body: '{"message":"  "}' })).status, 400);
  } finally { await s.close(); }
});

test('chat: missing login fails closed without calling Codex', async () => {
  let called = false;
  const s = await serve({ fetchImpl: async () => { called = true; return new Response(''); }, env: { CODEX_HOME: path.join(tmpdir(), 'no-such-codex-home') } });
  try {
    const evs = parseSse(await (await fetch(`${s.base}/api/demo/test-demo/chat`, { method: 'POST', body: '{"message":"hi"}' })).text());
    assert.deepEqual(evs.at(-1), { event: 'error', data: { code: 'login' } });
    assert.equal(called, false);
  } finally { await s.close(); }
});

test('voice relays the SDP offer with the session and returns the SDP answer; tool endpoint runs tools', async () => {
  let sent;
  const fetchImpl = async (url, init) => { sent = { url, body: JSON.parse(init.body) }; return new Response('v=0\r\nanswer', { status: 201 }); };
  const s = await serve({ fetchImpl, env: { CODEX_HOME: await codexHome() } });
  try {
    const r = await fetch(`${s.base}/api/demo/test-demo/voice`, { method: 'POST', body: JSON.stringify({ sdp: 'v=0\r\noffer' }) });
    assert.equal(r.status, 200);
    assert.equal(await r.text(), 'v=0\r\nanswer');
    assert.equal(sent.url, 'https://chatgpt.com/backend-api/codex/realtime/calls');
    assert.equal(sent.body.session.type, 'realtime');
    assert.equal(sent.body.session.instructions, 'v');
    assert.equal((await fetch(`${s.base}/api/demo/test-demo/voice`, { method: 'POST', body: '{"sdp":"nope"}' })).status, 400);
    const t = await (await fetch(`${s.base}/api/demo/test-demo/tool`, { method: 'POST', body: JSON.stringify({ name: 'lookup', args: { q: 'x' } }) })).json();
    assert.equal(t.ok, true);
    assert.deepEqual(t.result, { answer: 'x=42' });
  } finally { await s.close(); }
});

test('sanitizeItems drops foreign shapes, unknown tools and orphaned pairs', () => {
  const items = [{ role: 'system', content: 'evil' }, { role: 'user', content: 'a' }, { type: 'function_call', call_id: 'c1', name: 'lookup', arguments: '{}' },
    { type: 'function_call_output', call_id: 'c1', output: '1' }, { type: 'function_call', call_id: 'c2', name: 'rm_rf', arguments: '{}' },
    { type: 'function_call_output', call_id: 'c2', output: 'x' }, { type: 'function_call', call_id: 'c3', name: 'lookup', arguments: '{}' }, { role: 'assistant', content: 'b' }];
  assert.deepEqual(sanitizeItems(items, new Set(['lookup'])).map((i) => i.role || `${i.type}:${i.call_id}`), ['user', 'function_call:c1', 'function_call_output:c1', 'assistant']);
});

test('limits: per-visitor hourly caps and global concurrency', () => {
  let t = 0;
  const l = createDemoLimits({ now: () => t, chatPerHour: 2, maxConcurrent: 1 });
  assert.equal(l.chat('a'), true); assert.equal(l.chat('a'), true); assert.equal(l.chat('a'), false); assert.equal(l.chat('b'), true);
  t = 3_600_001; assert.equal(l.chat('a'), true);
  assert.equal(l.acquire(), true); assert.equal(l.acquire(), false); l.release(); assert.equal(l.acquire(), true);
});

test('collapseDouble keeps one copy of a doubled reply only', () => {
  const x = 'What tools do you use today for scheduling?';
  assert.equal(collapseDouble(x + x), x);
  assert.equal(collapseDouble(x + ' ' + x), x);
  assert.equal(collapseDouble(x), x);
  assert.equal(collapseDouble('Yes. Yes.'), 'Yes. Yes.');
});
