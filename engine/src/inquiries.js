// Durable website inquiries: every inquiry is one row in `inquiries`, written before anyone is told it worked.
// That row is also the outbox: deliverDue() sends it to The Tribunal (INTERFACES section 2) until it is accepted
// or dead-lettered. Never logs or alerts with personal details.
import crypto from 'node:crypto';
import { githubConfigured, upsertIssue } from './github.js';

export const PARTIAL_DELAY_MS = 20 * 60_000; // a visitor who finishes the form gets one delivery, not two
export const MAX_ATTEMPTS = 16; // about two days with the backoff below
const LEASE_MS = 60_000;
const STUCK_MS = 60 * 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isSubmissionId = (v) => typeof v === 'string' && UUID.test(v);

export const backoffMs = (attempt, random = Math.random) =>
  Math.round(Math.min(60_000 * 2 ** (attempt - 1), 6 * 3_600_000) * (0.85 + random() * 0.3));

const ROLES = new Set(['owner', 'executive', 'manager', 'other']); // the site's option values
const iso = (v) => { const d = new Date(v || ''); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };
const contractTouch = (t, at) => ({
  source: t?.source || '(direct)', medium: t?.medium || '(none)', campaign: t?.campaign || '', content: t?.content || '', term: t?.term || '',
  referrer_host: t?.referrer || '', landing_path: t?.landing || '/', at: iso(t?.ts) || at,
});

/** The exact body The Tribunal accepts. */
export function toContract(v, now = new Date()) {
  const at = now.toISOString();
  return {
    submission_id: v.submissionId, stage: v.stage,
    first_name: v.firstName || 'there', ...(v.lastName ? { last_name: v.lastName } : {}), email: v.email,
    ...(v.phone ? { phone: v.phone } : {}), ...(v.companyName ? { company_name: v.companyName } : {}),
    answers: {
      ...(ROLES.has(v.role) ? { role: v.role } : {}),
      business_type: v.businessType || 'not-shared', revenue: v.revenue || 'not-shared', project_type: v.projectType || 'not-shared',
      timeline: v.timeline || 'not-shared', budget: v.budget || 'not-sure',
      ...(v.projectDetails ? { project_details: v.projectDetails } : {}),
    },
    consent: { sms: v.consent.sms, call: v.consent.call, text_version: v.consent.textVersion, collected_at: v.consent.collectedAt || at },
    attribution: { first: contractTouch(v.first, at), last: contractTouch(v.last, at) },
    page: v.page || '/', test: v.test === true,
  };
}

/** Stores a new inquiry or upgrades the same one. A finished form is never downgraded by a late partial. */
export async function storeInquiry(db, v, { now = new Date() } = {}) {
  const payload = toContract(v, now);
  const { consent: { collected_at: _at, ...consent }, attribution: _attr, ...rest } = payload;
  const hash = crypto.createHash('sha256').update(JSON.stringify({ ...rest, consent })).digest('hex');
  const due = new Date(now.getTime() + (v.stage === 'partial' ? PARTIAL_DELAY_MS : 0));
  const args = [v.submissionId, v.stage, JSON.stringify(payload), hash, v.qualified, v.qualifyReason, v.test === true, due, now];
  const known = (await db.query('SELECT 1 AS n FROM inquiries WHERE submission_id = $1', [v.submissionId])).rows.length > 0;
  // Two first submits can race: the loser inserts nothing and falls through to the update.
  const made = known ? { rows: [] } : await db.query(`INSERT INTO inquiries (submission_id, stage, payload, payload_hash, qualified, qualify_reason, is_test, next_attempt_at, created_at, updated_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9) ON CONFLICT (submission_id) DO NOTHING RETURNING submission_id`, args);
  if (made.rows.length) return { duplicate: false, changed: true };
  const upd = await db.query(`UPDATE inquiries SET stage = $2, payload = $3, payload_hash = $4, qualified = $5, qualify_reason = $6, is_test = $7, next_attempt_at = $8, updated_at = $9,
      revision = revision + 1, status = 'pending', attempts = 0, last_error = NULL, alerted_at = NULL
    WHERE submission_id = $1 AND payload_hash <> $4 AND (stage = 'partial' OR $2 = 'qualified_form') RETURNING submission_id`, args);
  return { duplicate: true, changed: upd.rows.length > 0 };
}

export function tribunalConfig(env = process.env) {
  const base = String(env.TRIBUNAL_BASE_URL || '').trim().replace(/\/+$/, '');
  const key = String(env.TRIBUNAL_INQUIRY_KEY || '').trim(), secret = String(env.TRIBUNAL_INQUIRY_SECRET || '').trim();
  if (!base || !key || !secret) return null;
  if (!/^https:\/\//.test(base) && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(base)) return null; // personal data needs TLS
  return { url: `${base}/api/v1/p/inquiries/${encodeURIComponent(key)}`, secret };
}

export const sign = (secret, timestamp, raw) => crypto.createHmac('sha256', secret).update(`${timestamp}.${raw}`).digest('hex');

async function send(cfg, payload, { fetchImpl, now }) {
  const raw = JSON.stringify(payload);
  const ts = String(Math.floor(now.getTime() / 1000));
  let res;
  try {
    res = await fetchImpl(cfg.url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(15_000), body: raw,
      headers: { 'content-type': 'application/json', 'x-inquiry-timestamp': ts, 'x-inquiry-signature': sign(cfg.secret, ts, raw) } });
  } catch { return { ok: false, error: 'unreachable' }; }
  if (res.status === 202 || res.status === 200) {
    const body = await res.json().catch(() => null);
    return body && body.inquiry_id ? { ok: true, inquiryId: String(body.inquiry_id).slice(0, 100) } : { ok: false, error: 'unexpected_reply' };
  }
  const retryAfter = Number(res.headers.get('retry-after'));
  // Only a body The Tribunal will never accept is final. Bad keys, wrong URLs and outages can all be fixed.
  return { ok: false, final: [400, 413, 422].includes(res.status), error: `http_${res.status}`, retryAfterMs: retryAfter > 0 ? Math.min(retryAfter, 21_600) * 1000 : 0 };
}

export async function deliverDue({ db, env = process.env, fetchImpl = globalThis.fetch, now = () => new Date(), log = console, limit = 25 }) {
  const cfg = tribunalConfig(env);
  const out = { configured: Boolean(cfg), delivered: 0, retrying: 0, dead: 0 };
  if (!cfg) return out;
  const due = (await db.query(`SELECT submission_id FROM inquiries WHERE status = 'pending' AND next_attempt_at <= $1 AND (lease_until IS NULL OR lease_until < $1)
    ORDER BY next_attempt_at LIMIT ${Number(limit)}`, [now()])).rows;
  for (const { submission_id: id } of due) {
    const t = now();
    const row = (await db.query(`UPDATE inquiries SET lease_until = $3, attempts = attempts + 1 WHERE submission_id = $1 AND status = 'pending' AND next_attempt_at <= $2
      AND (lease_until IS NULL OR lease_until < $2) RETURNING payload, revision, attempts`, [id, t, new Date(t.getTime() + LEASE_MS)])).rows[0];
    if (!row) continue; // another replica has it
    const r = await send(cfg, row.payload, { fetchImpl, now: t });
    const done = now();
    const dead = !r.ok && (r.final || row.attempts >= MAX_ATTEMPTS);
    const status = r.ok ? 'delivered' : dead ? 'dead' : 'pending';
    // A newer answer may have arrived mid-send: then this result is not about the current row, only free the lease.
    const saved = await db.query(`UPDATE inquiries SET status = $3, last_error = $4, next_attempt_at = $5, delivered_at = $6, tribunal_inquiry_id = COALESCE($7, tribunal_inquiry_id), lease_until = NULL, updated_at = $8
      WHERE submission_id = $1 AND revision = $2 RETURNING submission_id`,
    [id, row.revision, status, r.ok ? null : r.error, new Date(done.getTime() + (r.ok || dead ? 0 : Math.max(backoffMs(row.attempts), r.retryAfterMs || 0))), r.ok ? done : null, r.inquiryId || null, done]);
    if (!saved.rows.length) { await db.query('UPDATE inquiries SET lease_until = NULL WHERE submission_id = $1', [id]); continue; }
    if (r.ok) out.delivered++; else if (dead) out.dead++; else out.retrying++;
    if (!r.ok) log.error(`[inquiry] delivery ${dead ? 'dead-lettered' : 'will retry'} (${r.error}, attempt ${row.attempts})`);
  }
  if (out.delivered) log.log(`[inquiry] delivered ${out.delivered}`);
  return out;
}

export async function inquiryStatus(db, env = process.env, now = new Date()) {
  const rows = (await db.query('SELECT status, stage, qualified, last_error, created_at, delivered_at, next_attempt_at, attempts FROM inquiries WHERE is_test = false')).rows;
  const is = (s) => rows.filter((r) => r.status === s);
  const pending = is('pending'), dead = is('dead');
  const waiting = pending.filter((r) => r.attempts > 0 || new Date(r.next_attempt_at) <= now);
  const oldest = waiting.map((r) => +new Date(r.created_at)).sort((a, b) => a - b)[0];
  const failing = [...dead, ...pending].filter((r) => r.last_error);
  const configured = Boolean(tribunalConfig(env));
  const last = is('delivered').map((r) => +new Date(r.delivered_at)).sort((a, b) => b - a)[0];
  return {
    state: !configured ? 'not_configured' : dead.length || failing.length ? 'failing' : 'ok', configured,
    total: rows.length, partial: rows.filter((r) => r.stage === 'partial').length, qualified: rows.filter((r) => r.qualified).length,
    delivered: is('delivered').length, pending: pending.length, dead: dead.length,
    oldestWaitingMinutes: oldest ? Math.round((now - oldest) / 60_000) : 0, lastDeliveredAt: last ? new Date(last).toISOString() : null,
    errors: Object.fromEntries([...new Set(failing.map((r) => r.last_error))].map((e) => [e, failing.filter((r) => r.last_error === e).length])),
  };
}

/** Puts dead letters (all, or one) and waiting retries back at the front of the queue. */
export async function retryInquiries(db, id = null, now = new Date()) {
  const { rows } = await db.query(`UPDATE inquiries SET status = 'pending', attempts = 0, next_attempt_at = $1, alerted_at = NULL WHERE (status = 'dead' OR (status = 'pending' AND last_error IS NOT NULL))
    ${id ? 'AND submission_id = $2' : ''} RETURNING submission_id`, id ? [now, id] : [now]);
  return rows.length;
}

/** Hourly job: deliver what is due, then raise one alert per batch of newly stuck or dead inquiries. */
export async function run({ db, env = process.env, log = console, now = () => new Date(), fetchImpl, alert = upsertIssue }) {
  const out = await deliverDue({ db, env, log, now, ...(fetchImpl ? { fetchImpl } : {}) });
  const t = now();
  const stuck = (await db.query(`SELECT submission_id FROM inquiries WHERE alerted_at IS NULL AND (status = 'dead' OR (status = 'pending' AND next_attempt_at < $2 AND created_at < $1)) AND is_test = false`,
    [new Date(t.getTime() - STUCK_MS), new Date(t.getTime() + 6 * 3_600_000)])).rows;
  if (stuck.length && githubConfigured(env)) {
    await alert({ title: 'Website inquiries are not reaching the CRM', label: 'engine-alert',
      body: 'At least one website inquiry is saved in the engine but The Tribunal has not accepted it. Nothing is lost. Check `inquiries` in `GET /api/admin/status`, fix the cause, then `POST /api/admin/inquiries/retry`. No personal details are included here.' }, env);
    for (const { submission_id: id } of stuck) await db.query('UPDATE inquiries SET alerted_at = $2 WHERE submission_id = $1', [id, t]);
  }
  return { ...out, stuck: stuck.length };
}

/** Fast path beside the hourly job: runs right after an inquiry is stored and every 30 seconds. */
export function createDeliverer(opts) {
  let busy = null, again = false, timer = null;
  const kick = () => {
    if (busy) { again = true; return busy; }
    busy = (async () => {
      do { again = false; await deliverDue(opts); } while (again);
    })().catch((e) => (opts.log || console).error('[inquiry] delivery loop failed', String(e.code || e.name))).finally(() => { busy = null; });
    return busy;
  };
  return { kick, start(ms = 30_000) { timer = setInterval(kick, ms); void kick(); }, stop() { if (timer) clearInterval(timer); return busy || Promise.resolve(); } };
}
