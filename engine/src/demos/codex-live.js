// Live (interactive) AI for the public demos, on the owner's Codex (ChatGPT) subscription.
// Same login as `codex exec`: reads $CODEX_HOME/auth.json per call and never logs, copies or writes it.
// Token refresh stays with the Codex CLI (one refresher): when the access token is close to expiry we
// kick a tiny `codex exec`, which rotates auth.json itself. No API key and no paid fallback exist here.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { codexHome, runCodex } from '../codex.js';

export const CODEX_BASE = 'https://chatgpt.com/backend-api/codex';
const REFRESH_WHEN_MS = 36 * 3_600_000;
let refreshing = null;
let lastRefreshKick = 0;

export class LiveUnavailable extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

function jwtExpMs(token) {
  try { return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).exp * 1000; } catch { return 0; }
}

/** Ask the Codex CLI to refresh the login (deduped, at most every 6 h unless forced). */
export function kickRefresh({ env = process.env, force = false, run = runCodex } = {}) {
  if (refreshing) return refreshing;
  if (!force && Date.now() - lastRefreshKick < 6 * 3_600_000) return Promise.resolve();
  lastRefreshKick = Date.now();
  refreshing = run('Reply with OK', { env, timeoutMs: 120_000 }).catch(() => {}).finally(() => { refreshing = null; });
  return refreshing;
}

export async function codexHeaders(env = process.env, deps = {}) {
  let auth;
  try { auth = JSON.parse(await readFile(path.join(codexHome(env), 'auth.json'), 'utf8')); } catch { throw new LiveUnavailable('login', 'Codex login missing'); }
  const t = auth && auth.tokens;
  if (auth.auth_mode !== 'chatgpt' || !t || !t.access_token) throw new LiveUnavailable('login', 'Codex subscription login missing');
  const left = jwtExpMs(t.access_token) - Date.now();
  if (left < REFRESH_WHEN_MS) kickRefresh({ env, run: deps.run });
  if (left <= 60_000) throw new LiveUnavailable('login', 'Codex login is refreshing');
  return { Authorization: `Bearer ${t.access_token}`, originator: 'codex_cli_rs', ...(t.account_id ? { 'chatgpt-account-id': t.account_id } : {}) };
}

function classify(status, text) {
  if (status === 401 || status === 403) return 'login';
  if (status === 429 || /usage_limit|rate_limit|usage_not_included/i.test(text)) return 'usage';
  return 'upstream';
}

async function* sse(body) {
  const dec = new TextDecoder();
  let buf = '';
  for await (const chunk of body) {
    buf += dec.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, i); buf = buf.slice(i + 2);
      const data = block.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
      if (!data || data === '[DONE]') continue;
      try { yield JSON.parse(data); } catch {}
    }
  }
}

/** One Responses call on the Codex endpoint; yields the raw SSE events. */
export async function* codexResponses({ model, instructions, input, tools = [], reasoning = 'low', signal }, { env = process.env, fetchImpl = fetch, run } = {}) {
  const headers = await codexHeaders(env, { run });
  const body = { model, store: false, stream: true, instructions, input, parallel_tool_calls: false,
    reasoning: { effort: reasoning, summary: 'auto' }, ...(tools.length ? { tools, tool_choice: 'auto' } : {}) };
  const res = await fetchImpl(`${CODEX_BASE}/responses`, { method: 'POST', signal,
    headers: { ...headers, 'Content-Type': 'application/json', Accept: 'text/event-stream', 'OpenAI-Beta': 'responses=experimental' }, body: JSON.stringify(body) });
  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => '');
    const code = classify(res.status, text);
    if (code === 'login') kickRefresh({ env, force: true, run });
    throw new LiveUnavailable(code, `Codex ${res.status}: ${text.replace(/\s+/g, ' ').slice(0, 200)}`);
  }
  for await (const ev of sse(res.body)) {
    if (ev.type === 'error' || ev.type === 'response.failed') {
      const msg = JSON.stringify(ev.error || (ev.response && ev.response.error) || ev).slice(0, 300);
      throw new LiveUnavailable(classify(0, msg), `Codex stream error: ${msg}`);
    }
    yield ev;
  }
}

/** Realtime voice: relays the browser's SDP offer and returns the SDP answer (WebRTC media then flows browser <-> OpenAI). */
export async function realtimeCall({ sdp, session }, { env = process.env, fetchImpl = fetch, run } = {}) {
  const headers = await codexHeaders(env, { run });
  const res = await fetchImpl(`${CODEX_BASE}/realtime/calls`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sdp, session }), signal: AbortSignal.timeout(20_000) });
  const text = await res.text();
  if (!res.ok || !text.startsWith('v=0')) {
    const code = classify(res.status, text);
    if (code === 'login') kickRefresh({ env, force: true, run });
    throw new LiveUnavailable(code, `Codex realtime ${res.status}: ${text.replace(/\s+/g, ' ').slice(0, 200)}`);
  }
  return text;
}
