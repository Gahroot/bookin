import { todayNY } from './db.js';
// Minimal scheduler: hour-granular slots in America/New_York, job_runs bookkeeping,
// retry with backoff, catch-up of missed slots on boot, and an overlap lock.


export const TZ = 'America/New_York';
const HOUR = 3_600_000;

export function zonedParts(date, tz = TZ) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  return { dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), hour: Number(p.hour) };
}

/**
 * Most recent slot at or before `now` for a schedule.
 * schedule: { hourly: true } | { hour: 7, days?: [0..6] }  (days omitted = every day)
 */
export function lastSlot(schedule, now = new Date(), tz = TZ) {
  let t = Math.floor(now.getTime() / HOUR) * HOUR; // NY offsets are whole hours
  if (schedule.hourly) return new Date(t);
  for (let i = 0; i < 24 * 8; i++, t -= HOUR) {
    const { dow, hour } = zonedParts(new Date(t), tz);
    if (hour === schedule.hour && (!schedule.days || schedule.days.includes(dow))) return new Date(t);
  }
  return null;
}

export function nextSlot(schedule, now = new Date()) {
  const t = Math.floor(now.getTime() / HOUR) * HOUR;
  for (let i = 1; i <= 24 * 8; i++) {
    const candidate = new Date(t + i * HOUR);
    if (+lastSlot(schedule, candidate) === +candidate) return candidate;
  }
  return null;
}

// Nonblocking session lock; the dedicated session releases it on process/connection loss.
export async function withJobLock(db, name, fn) {
  const client = await db.connect();
  let held = false, broken = false;
  const onError = () => { broken = true; };
  client.on('error', onError);
  try {
    held = (await client.query('SELECT pg_try_advisory_lock(8472202, hashtext($1)) AS held', [name])).rows[0].held;
    if (held) return await fn(client);
  } finally {
    try { if (held && !broken) await client.query('SELECT pg_advisory_unlock(8472202, hashtext($1))', [name]); }
    catch { broken = true; }
    finally { client.removeListener('error', onError); client.release(broken); }
  }
}

export async function withRetry(fn, { tries = 3, baseMs = 30_000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), onAttempt = () => {} } = {}) {
  let lastErr;
  for (let attempt = 1; attempt <= tries; attempt++) {
    await onAttempt(attempt);
    try {
      return { result: await fn(attempt), attempts: attempt };
    } catch (e) {
      lastErr = e;
      // Never retry HTTP 400/401/403/404; a bad JSON reply gets at most one retry (maxAttempts 2).
      const limit = e && e.maxAttempts ? Math.min(tries, e.maxAttempts) : tries;
      if ((e && (e.retryable === false || e.budget)) || attempt >= limit) {
        throw Object.assign(e instanceof Error ? e : new Error(String(e)), { attempts: attempt });
      }
      await sleep(baseMs * 2 ** (attempt - 1));
    }
  }
  throw Object.assign(lastErr instanceof Error ? lastErr : new Error(String(lastErr)), { attempts: tries });
}

export function createScheduler({ db, jobs, ctx = {}, now = () => new Date(), retry = {}, onFailure = async () => {}, log = console, lock = (_db, _name, fn) => fn(), maxCatchUpHours = 24 * 8 }) {
  const running = new Set();
  let timer = null;

  // A slot is due if it never ran, or its latest run was deferred (Codex unavailable) over an hour ago.
  async function isDue(name, slot, n = now()) {
    const { rows } = await db.query("SELECT status, finished_at FROM job_runs WHERE job = $1 AND slot = $2 AND status <> 'abandoned' ORDER BY id DESC LIMIT 1", [name, slot]);
    if (!rows.length) return true;
    const r = rows[0];
    if (jobs[name].currentDay && r.finished_at && ['deferred', 'failed'].includes(r.status)) {
      return n - new Date(r.finished_at) >= HOUR / 4;
    }
    return r.status === 'deferred' && r.finished_at && n - new Date(r.finished_at) >= HOUR;
  }

  async function runJob(name, slot, scheduled = false) {
    if (running.has(name)) return { skipped: 'locked' };
    running.add(name);
    try {
      return await lock(db, name, async (lockedDb = db) => {
        // Only the lock holder can abandon a crashed predecessor, never a live replica.
        await lockedDb.query("UPDATE job_runs SET status = 'abandoned', finished_at = now() WHERE job = $1 AND status = 'running'", [name]);
        if (jobs[name].currentDay && todayNY(slot) !== todayNY(now())) return { skipped: 'expired' };
        if (scheduled && !(await isDue(name, slot))) return { skipped: 'already run' };
        return execute(name, slot, lockedDb);
      });
    } finally { running.delete(name); }
  }

  async function execute(name, slot, db) {
    let id;
    try {
      const ins = await db.query("INSERT INTO job_runs (job, slot, status, attempts) VALUES ($1,$2,'running',0) RETURNING id", [name, slot]);
      id = ins.rows[0].id;
      const { result, attempts } = await withRetry((attempt) => jobs[name].run({ ...ctx, db, attempt, slot, log, now }), {
        ...retry,
        onAttempt: (a) => db.query('UPDATE job_runs SET attempts = $2 WHERE id = $1', [id, a])
      });
      const status = result?.jobStatus || (result?.skipped ? 'skipped' : 'ok');
      await db.query('UPDATE job_runs SET status = $2, finished_at = $5, result = $3, attempts = $4 WHERE id = $1', [id, status, JSON.stringify(result ?? null), attempts, now()]);
      log.log(`[job] ${name} ${status}`);
      return { status, result };
    } catch (e) {
      if (e && e.defer) { // Codex temporarily unavailable: not a failure; the slot is retried in an hour (no alert)
        const result = { deferred: jobs[name].currentDay ? 'provider unavailable or capped' : String(e.message).slice(0, 500) };
        if (id) await db.query("UPDATE job_runs SET status = 'deferred', finished_at = $3, result = $2 WHERE id = $1", [id, JSON.stringify(result), now()]);
        log.log(`[job] ${name} deferred: ${result.deferred}`);
        return { status: 'deferred', result };
      }
      if (e && e.budget) { // over the AI budget mid-run: a skip, not a failure (no alert, no retry)
        const result = { skipped: 'budget', reason: 'budget', detail: e.message };
        if (id) await db.query("UPDATE job_runs SET status = 'skipped', finished_at = now(), result = $2 WHERE id = $1", [id, JSON.stringify(result)]);
        log.log(`[job] ${name} skipped (budget)`);
        return { status: 'skipped', result };
      }
      const msg = jobs[name].currentDay ? `Daily publishing dependency failed${e?.status ? ` (HTTP ${e.status})` : ''}` : String((e && e.message) || e).slice(0, 4000);
      if (id) await db.query("UPDATE job_runs SET status = 'failed', finished_at = $3, error = $2 WHERE id = $1", [id, msg, now()]);
      log.error(`[job] ${name} failed: ${msg}`);
      try { if (!jobs[name].currentDay && name !== 'discover') await onFailure(name, msg); } catch (ae) { log.error('[alert] failed', ae.message); }
      return { status: 'failed', error: msg };
    }
  }

  async function tick() {
    const n = now();
    const out = [];
    for (const [name, job] of Object.entries(jobs)) {
      if (!job.schedule) continue;
      const slot = lastSlot(job.schedule, n);
      if (!slot || n - slot > maxCatchUpHours * HOUR) continue;
      if (running.has(name) || (job.currentDay && todayNY(slot) !== todayNY(n))) continue;
      const ran = await runJob(name, slot, true);
      if (ran?.status) out.push(name); // sequential: one job at a time keeps resource use low
    }
    return out;
  }

  return {
    jobs,
    has: (name) => Object.hasOwn(jobs, name),
    runJob,
    tick,
    trigger(name) {
      if (running.has(name)) return false;
      const job = jobs[name];
      const n = now();
      const slot = job.currentDay ? lastSlot(job.schedule, n) : n;
      if (!slot || (job.currentDay && todayNY(slot) !== todayNY(n))) return false;
      runJob(name, slot, Boolean(job.currentDay)).catch((e) => log.error(e));
      return true;
    },
    async start(intervalMs = 60_000) {
      const loop = async () => { try { await tick(); } catch (e) { log.error('[scheduler] tick', e.message); } };
      timer = setInterval(loop, intervalMs);
      loop(); // catch up any missed slot right away
    },
    stop() { if (timer) clearInterval(timer); },
    async status() {
      const { rows } = await db.query(
        `SELECT DISTINCT ON (job) job, slot, status, attempts, started_at, finished_at, CASE WHEN job = 'draft' THEN result ELSE NULL END AS result FROM job_runs ORDER BY job, started_at DESC, id DESC`
      );
      return {
        timezone: TZ,
        running: [...running],
        jobs: Object.fromEntries(Object.entries(jobs).map(([k, j]) => [k, { schedule: j.schedule, nextSlot: j.schedule ? nextSlot(j.schedule, now()) : null, last: rows.find((r) => r.job === k) || null }]))
      };
    }
  };
}
