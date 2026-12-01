// Agent loop + HTTP routes for the live demos (/api/demo/*). Tools run here, on synthetic data only.
// Stateless: the browser keeps the conversation `items` the server returns and sends them back each turn.
import crypto from 'node:crypto';
import { recordUsage } from '../db.js';
import { codexResponses, realtimeCall, LiveUnavailable } from './codex-live.js';

export const DEFAULT_MODEL = (env = process.env) => env.DEMO_MODEL || 'gpt-6.2-sol';
const MAX_ITEMS = 60;
const MAX_ITEMS_BYTES = 96_000;
const MAX_MESSAGE = 2_000;

/**
 * A demo module (src/demos/<slug>.js) default-exports:
 * { slug, title, instructions, model?, reasoning?: 'low'|'medium'|'high', maxSteps?,
 *   tools: [{ name, description, parameters (strict JSON schema), label?(args) => string,
 *             run: async (args, ctx) => ({ result, ui?, citations? }) }],
 *   voice?: { model?, voice?, instructions, session?, tools?: same shape as tools } }
 * `result` goes back to the model; `ui` (any JSON) is streamed to the page for custom rendering;
 * `citations` ([{ id, title, quote?, source? }]) are shown in the "under the hood" panel.
 */
export function toCodexTool(t) {
  return { type: 'function', name: t.name, description: t.description, parameters: t.parameters, strict: true };
}

const userItem = (text) => ({ role: 'user', content: text });

/** Keeps only item shapes we produce ourselves and caps size (oldest dropped first, in whole turns). */
export function sanitizeItems(items, toolNames) {
  if (!Array.isArray(items)) return [];
  const out = [];
  for (const it of items.slice(-MAX_ITEMS)) {
    if (!it || typeof it !== 'object') continue;
    if ((it.role === 'user' || it.role === 'assistant') && typeof it.content === 'string') out.push({ role: it.role, content: it.content.slice(0, 8000) });
    else if (it.type === 'function_call' && toolNames.has(it.name) && typeof it.call_id === 'string' && typeof it.arguments === 'string')
      out.push({ type: 'function_call', call_id: it.call_id.slice(0, 80), name: it.name, arguments: it.arguments.slice(0, 8000) });
    else if (it.type === 'function_call_output' && typeof it.call_id === 'string' && typeof it.output === 'string')
      out.push({ type: 'function_call_output', call_id: it.call_id.slice(0, 80), output: it.output.slice(0, 16000) });
  }
  // Drop orphaned calls/outputs so the API never sees a half pair.
  const calls = new Set(out.filter((i) => i.type === 'function_call').map((i) => i.call_id));
  const outs = new Set(out.filter((i) => i.type === 'function_call_output').map((i) => i.call_id));
  let clean = out.filter((i) => !i.type || (calls.has(i.call_id) && outs.has(i.call_id)));
  while (clean.length && JSON.stringify(clean).length > MAX_ITEMS_BYTES) {
    const next = clean.findIndex((i, n) => n > 0 && i.role === 'user');
    clean = next > 0 ? clean.slice(next) : [];
  }
  return clean;
}

async function runTool(tool, args, ctx) {
  const t0 = Date.now();
  try {
    const out = (await tool.run(args, ctx)) || {};
    const seen = new Set();
    const citations = Array.isArray(out.citations) ? out.citations.filter((c) => c && !seen.has(c.id) && seen.add(c.id)) : undefined;
    return { ok: true, ms: Date.now() - t0, result: out.result ?? null, ui: out.ui, citations };
  } catch (e) {
    return { ok: false, ms: Date.now() - t0, result: { error: String(e && e.message || e).slice(0, 300) } };
  }
}

/** One user turn: model <-> tools until the model answers in text. `emit(event, data)` streams to the page. */
export async function runChat(demo, { items, message }, emit, { env = process.env, fetchImpl, db, signal, run } = {}) {
  const tools = demo.tools || [];
  const byName = new Map(tools.map((t) => [t.name, t]));
  const history = sanitizeItems(items, new Set(byName.keys()));
  const added = [userItem(String(message).slice(0, MAX_MESSAGE))];
  const model = demo.model || DEFAULT_MODEL(env);
  const maxSteps = demo.maxSteps || 6;
  // `message` lets tools read the visitor's latest message directly instead of the model copying it out.
  const ctx = { env, db, slug: demo.slug, message: String(message).slice(0, MAX_MESSAGE) };
  emit('meta', { model, demo: demo.slug, runtime: 'Codex subscription' });
  for (let step = 0; step < maxSteps; step++) {
    const calls = [];
    let text = '';
    const t0 = Date.now();
    const stream = codexResponses({ model, instructions: demo.instructions, input: [...history, ...added], tools: tools.map(toCodexTool),
      reasoning: demo.reasoning || 'low', signal }, { env, fetchImpl, run });
    for await (const ev of stream) {
      if (ev.type === 'response.output_text.delta') { text += ev.delta; emit('text', { delta: ev.delta }); }
      else if (ev.type === 'response.reasoning_summary_text.delta') emit('thinking', { delta: ev.delta });
      else if (ev.type === 'response.reasoning_summary_part.done') emit('thinking', { delta: '\n\n' });
      else if (ev.type === 'response.output_item.done' && ev.item && ev.item.type === 'function_call') calls.push(ev.item);
      else if (ev.type === 'response.completed' && ev.response && ev.response.usage) {
        const u = ev.response.usage;
        emit('usage', { step, ms: Date.now() - t0, inputTokens: u.input_tokens || 0, outputTokens: u.output_tokens || 0 });
        recordUsage(db, { job: `demo:${demo.slug}`, provider: 'codex', model, inputTokens: u.input_tokens || 0, outputTokens: u.output_tokens || 0 }).catch(() => {});
      }
    }
    if (text) added.push({ role: 'assistant', content: collapseDouble(text) });
    if (!calls.length) break;
    for (const c of calls) {
      const tool = byName.get(c.name);
      let args = {};
      try { args = JSON.parse(c.arguments || '{}'); } catch {}
      const label = tool && tool.label ? safeLabel(tool, args) : c.name;
      emit('tool_call', { id: c.call_id, name: c.name, label, args });
      const r = tool ? await runTool(tool, args, ctx) : { ok: false, ms: 0, result: { error: 'unknown tool' } };
      emit('tool_result', { id: c.call_id, name: c.name, ok: r.ok, ms: r.ms, result: r.result, citations: r.citations || [] });
      if (r.ui !== undefined) emit('ui', { id: c.call_id, name: c.name, ui: r.ui });
      added.push({ type: 'function_call', call_id: c.call_id, name: c.name, arguments: c.arguments || '{}' },
        { type: 'function_call_output', call_id: c.call_id, output: JSON.stringify(r.result ?? null).slice(0, 16000) });
    }
    if (step === maxSteps - 1) emit('text', { delta: '\n\n(Stopped after the maximum number of steps for this demo.)' });
  }
  emit('done', { items: [...history, ...added] });
}

/** Models occasionally write the same reply twice in one message; keep one copy in the history. */
export function collapseDouble(text) {
  const t = text.trim();
  for (let i = Math.floor(t.length / 2) - 2; i <= Math.ceil(t.length / 2) + 2; i++) {
    if (i <= 0 || i >= t.length) continue;
    const a = t.slice(0, i).trim();
    if (a.length >= 20 && a === t.slice(i).trim()) return a;
  }
  return text;
}

function safeLabel(tool, args) { try { return String(tool.label(args)).slice(0, 160); } catch { return tool.name; } }

/** Sliding per-visitor + global limits. They protect the subscription's usage window; there is no spend cap. */
export function createDemoLimits({ now = Date.now, chatPerHour = 40, voicePerHour = 6, toolPerHour = 200, maxConcurrent = 12 } = {}) {
  const salt = crypto.randomBytes(16);
  const hits = new Map();
  let active = 0;
  const key = (ip, kind) => `${kind}:${crypto.createHmac('sha256', salt).update(String(ip)).digest('base64').slice(0, 16)}`;
  const take = (ip, kind, limit) => {
    const t = now(), k = key(ip, kind);
    const list = (hits.get(k) || []).filter((x) => t - x < 3_600_000);
    if (list.length >= limit) { hits.set(k, list); return false; }
    list.push(t); hits.set(k, list);
    if (hits.size > 50_000) hits.clear();
    return true;
  };
  return {
    chat: (ip) => take(ip, 'chat', chatPerHour),
    voice: (ip) => take(ip, 'voice', voicePerHour),
    tool: (ip) => take(ip, 'tool', toolPerHour),
    acquire: () => (active < maxConcurrent ? (++active, true) : false),
    release: () => { active = Math.max(0, active - 1); },
  };
}

async function readBody(req, max) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > max) throw Object.assign(new Error('too_large'), { status: 413 }); chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { throw Object.assign(new Error('invalid_json'), { status: 400 }); }
}

/** Handles /api/demo/*; returns false when the path isn't a demo route. */
export async function handleDemo(req, res, { path, headers, send, demos, limits, ip, env = process.env, fetchImpl, db, log = console, run }) {
  if (path === '/api/demo/status' && req.method === 'GET') return send(200, { demos: Object.keys(demos) }), true;
  const m = path.match(/^\/api\/demo\/([a-z0-9-]+)\/(chat|voice|tool)$/);
  if (!m) return false;
  const demo = demos[m[1]];
  if (!demo) return send(404, { error: 'unknown_demo' }), true;
  if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' }), true;
  const kind = m[2];

  if (kind === 'tool') {
    if (!limits.tool(ip)) return send(429, { error: 'rate_limited' }), true;
    const body = await readBody(req, 16_384);
    const pool = [...(demo.voice && demo.voice.tools || []), ...(demo.tools || [])];
    const tool = pool.find((t) => t.name === body.name);
    if (!tool) return send(404, { error: 'unknown_tool' }), true;
    const r = await runTool(tool, body.args && typeof body.args === 'object' ? body.args : {}, { env, db, slug: demo.slug });
    return send(200, r), true;
  }

  if (kind === 'voice') {
    if (!demo.voice) return send(404, { error: 'no_voice' }), true;
    if (!limits.voice(ip)) return send(429, { error: 'rate_limited' }), true;
    const body = await readBody(req, 32_768);
    if (typeof body.sdp !== 'string' || !body.sdp.startsWith('v=0')) return send(400, { error: 'invalid_sdp' }), true;
    const v = demo.voice;
    const session = { type: 'realtime', model: v.model || 'gpt-realtime', instructions: v.instructions,
      audio: { output: { voice: v.voice || 'marin' } }, ...(v.tools && v.tools.length ? { tools: v.tools.map(({ name, description, parameters }) => ({ type: 'function', name, description, parameters })) } : {}), ...(v.session || {}) };
    try {
      const answer = await realtimeCall({ sdp: body.sdp, session }, { env, fetchImpl, run });
      recordUsage(db, { job: `demo:${demo.slug}:voice`, provider: 'codex', model: session.model }).catch(() => {});
      res.writeHead(200, { ...headers, 'Content-Type': 'application/sdp' });
      res.end(answer);
    } catch (e) {
      log.error(`[demo] ${demo.slug} voice failed`, e instanceof LiveUnavailable ? e.code : 'error', String(e.message).slice(0, 160));
      send(503, { error: 'unavailable', code: e instanceof LiveUnavailable ? e.code : 'error' });
    }
    return true;
  }

  // chat
  if (!limits.chat(ip)) return send(429, { error: 'rate_limited' }), true;
  const body = await readBody(req, 128_000);
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) return send(400, { error: 'empty_message' }), true;
  if (!limits.acquire()) return send(503, { error: 'busy' }), true;
  const ac = new AbortController();
  res.on('close', () => ac.abort());
  res.writeHead(200, { ...headers, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' });
  const emit = (event, data) => { if (!res.writableEnded) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };
  const ping = setInterval(() => { if (!res.writableEnded) res.write(': ping\n\n'); }, 15_000);
  try {
    await runChat(demo, { items: body.items, message }, emit, { env, fetchImpl, db, signal: ac.signal, run });
  } catch (e) {
    if (!ac.signal.aborted) {
      log.error(`[demo] ${demo.slug} chat failed`, e instanceof LiveUnavailable ? e.code : 'error', String(e.message).slice(0, 160));
      emit('error', { code: e instanceof LiveUnavailable ? e.code : 'error' });
    }
  } finally {
    clearInterval(ping);
    limits.release();
    res.end();
  }
  return true;
}
