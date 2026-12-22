import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as GH from '../github.js';
import { todayNY } from '../db.js';
import { lastSlot } from '../scheduler.js';
import { evidenceByIds } from '../evidence.js';
import { evidenceEntries, writeArticle, reviseArticle, buildFiles, localCheck } from '../article.js';
import { isEditorialIntent } from '../editorial.js';
import { completeJson, complete } from '../llm.js';
import { editorialInventory, repeatsArticle, coveredBy } from '../existing.js';
import { parseDoc, jaccard } from '../content.js';
import { LOCAL_ROUNDS, writeFilesTo } from './draft.js';
import { autoPublish, gateOne, manualHold, runChecks, revisable, maxRevisions, closeDailyPr, dailyReviewHold, retiredArticlePr, DUPLICATE_REJECTED } from './gate.js';

export const DAILY_SCHEDULE = { hour: 4 };
export const RESERVE_TARGET = 3;
export const clearedSources = (env) => new Set(String(env.EDITORIAL_PUBLIC_SOURCES || '').split(',').map((s) => s.trim()).filter((s) => /^[a-z0-9-]+$/.test(s) && s !== 'worklog'));
export const cleared = (row, env) => row.public && clearedSources(env).has(row.source_id) && !/acquisition\.com/i.test(`${row.url} ${row.ref} ${row.text}`);
const doc = (art) => { const { data, body } = parseDoc(art.files[`content/articles/${art.slug}.md`]); return { ...data, body }; };
const unavailable = (reason) => ({ jobStatus: 'deferred', outcome: reason });
const get = (db, sql, args) => db.query(sql, args).then((r) => r.rows[0]);
const site = (env) => new URL(env.SITE_URL || 'https://nolangrout.com').origin;
async function transaction(db, fn) {
  await db.query('BEGIN');
  try {
    const result = await fn();
    await db.query('COMMIT');
    return result;
  } catch (e) {
    await db.query('ROLLBACK');
    throw e;
  }
}

const isCurrent = (day, now) => todayNY(now) === day && todayNY(lastSlot(DAILY_SCHEDULE, now)) === day;

export async function observeLive(slug, { env, fetchImpl = globalThis.fetch }) {
  const url = `${site(env)}/writing/${slug}`;
  const options = { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15_000) };
  const page = await fetchImpl(url, options);
  if (page.status === 404) return false;
  if (!page.ok) throw new Error('Public article check unavailable');
  const html = await page.text();
  const canonical = html.match(/<link\b[^>]*\brel="canonical"[^>]*>/gi) || [];
  if (!/<h1[\s>]/i.test(html) || canonical.length !== 1 || !canonical[0].includes(`href="${url}"`)) return false;
  const sitemap = await fetchImpl(`${site(env)}/sitemap.xml`, options);
  if (!sitemap.ok) throw new Error('Public sitemap check unavailable');
  return (await sitemap.text()).includes(`<loc>${url}</loc>`);
}

const depsFor = (deps) => ({ gh: GH.gh, withCheckout: GH.withCheckout, contentCheck: GH.contentCheck, commitAndPush: GH.commitAndPush, complete, completeJson, editorialInventory, gate: gateOne, observeLive, alert: GH.upsertIssue, ...deps });

async function vet(acc, { db, day, env, deps, log, inventory }) {
  if (!isEditorialIntent(acc.editorial_intent)) return null;
  const rows = await evidenceByIds(db, acc.evidence_ids);
  if (rows.length < 2 || rows.length !== acc.evidence_ids.length || rows.some((r) => !cleared(r, env))) return null;
  if (coveredBy(acc, rows.map((r) => r.ref), inventory.articles, { jaccard }) ||
      inventory.articles.some((a) => a.editorial_intent === acc.editorial_intent)) return null;
  const entries = evidenceEntries(rows);
  const project = inventory.projects.some((p) => p.slug === acc.project) ? acc.project : null;
  const opts = { entries, project, today: day, editorialIntent: acc.editorial_intent };
  const first = await writeArticle({ acc, entries, db, env, log, completeImpl: deps.completeJson });
  const slug = buildFiles(first, opts).slug;
  if ((await get(db, 'SELECT slug FROM articles WHERE slug = $1', [slug]))) return null;
  return deps.withCheckout(async (dir) => {
    let raw = first;
    const revisions = Math.min(LOCAL_ROUNDS, maxRevisions(env));
    for (let round = 0; round <= revisions; round++) {
      const built = buildFiles(raw, { ...opts, slug });
      if (/acquisition\.com/i.test(Object.values(built.files).join('\n')) || repeatsArticle(doc(built), inventory.articles, jaccard)) return null;
      const local = localCheck(built.files, rows);
      let feedback = local;
      if (!local.length) {
        await writeFilesTo(dir, built.files);
        const g = await runChecks(dir, Object.keys(built.files), { db, env, deps, log });
        if (g.pass) return built;
        if (!revisable(g)) throw new Error('Editorial checks unavailable or require owner review');
        feedback = [ ...g.checks.filter((c) => !c.ok).map((c) => c.detail), ...g.unlisted,
          ...g.verdicts.filter((v) => v.verdict !== 'supported').map((v) => `${v.claim}: ${v.verdict} (${v.reason})`),
          ...Object.values(g.editor).flatMap((e) => e.advice) ];
      }
      if (round < revisions) raw = await reviseArticle({ raw, entries, feedback, editorialIntent: opts.editorialIntent, db, env, log, completeImpl: deps.completeJson });
    }
    return null;
  }, { env });
}

async function replenish({ db, day, env, deps, log, loadInventory }) {
  const reserve = (await db.query("SELECT * FROM articles WHERE status = 'vetted' AND branch IS NULL ORDER BY created_at LIMIT 3")).rows;
  if (reserve.length >= RESERVE_TARGET) return null;
  const acc = await get(db, `SELECT * FROM accomplishments WHERE status = 'open' AND exec_score >= 7
    AND editorial_intent IS NOT NULL ORDER BY exec_score DESC, id LIMIT 1`);
  if (!acc) return null;
  const budget = await get(db, `UPDATE publication_days SET generated = generated + 1 WHERE day = $1 AND generated < 2 RETURNING generated`, [day]);
  if (!budget) return null;
  const remote = await loadInventory();
  const inventory = { ...remote, articles: [...remote.articles, ...reserve.map(doc)] };
  const built = await vet(acc, { db, day, env, deps, log, inventory });
  if (!built) {
    await db.query("UPDATE accomplishments SET status = 'rejected_quality', status_reason = 'Daily private vetting did not pass' WHERE id = $1 AND status = 'open'", [acc.id]);
    return 'rejected';
  }
  await transaction(db, async () => {
    await db.query(`INSERT INTO articles (slug, accomplishment_id, title, status, files, evidence_map)
      VALUES ($1,$2,$3,'vetted',$4,$5)`, [built.slug, acc.id, built.data.title, JSON.stringify(built.files), JSON.stringify({ ids: acc.evidence_ids })]);
    await db.query("UPDATE accomplishments SET status = 'drafted', article_slug = $2 WHERE id = $1 AND status = 'open'", [acc.id, built.slug]);
  });
  return 'vetted';
}

async function findPr(art, { deps, env }) {
  const repo = GH.repoName(env);
  if (art.pr_number) return deps.gh('GET', `/repos/${repo}/pulls/${art.pr_number}`, null, env);
  const list = await deps.gh('GET', `/repos/${repo}/pulls?state=all&per_page=100&head=${encodeURIComponent(`${repo.split('/')[0]}:${art.branch}`)}`, null, env);
  if (!Array.isArray(list) || list.length > 1) throw new Error('Ambiguous daily PR ownership');
  return list[0] || null;
}

const approval = (db, pr, slug) => get(db, "SELECT head_sha, revision_files FROM gate_results WHERE pr_number = $1 AND slugs = $2 AND outcome = 'approved' ORDER BY id DESC LIMIT 1", [pr.number, slug]);

async function adoptRevision(db, art, pr, approved, initial) {
  if (!approved?.revision_files || approved.head_sha !== pr.head.sha) return true;
  const files = approved.revision_files;
  const title = doc({ ...art, files }).title;
  // Promote only a validated payload observed at its recorded SHA, never a merely attempted push.
  const updated = await get(db, `UPDATE articles SET files = $5, title = $6, updated_at = now()
    WHERE slug = $1 AND branch = $2 AND pr_number = $3 AND initial_sha = $4 AND status = 'vetted'
    AND slug IN (SELECT slug FROM publication_days WHERE slug = $1 AND live_at IS NULL AND merge_sha IS NULL) RETURNING slug`,
    [art.slug, art.branch, pr.number, initial, JSON.stringify(files), title]);
  if (updated) Object.assign(art, { files, title });
  return Boolean(updated);
}

export async function publishDraft(art, { db, deps, env, now, day, loadInventory }) {
  const repo = GH.repoName(env);
  let pr = await findPr(art, { deps, env });
  if (!pr) {
    const inventory = await loadInventory();
    const rows = await evidenceByIds(db, art.evidence_map.ids);
    if (!rows.length || rows.length !== art.evidence_map.ids.length || rows.some((r) => !cleared(r, env))) return { outcome: 'blocked' };
    let ref;
    try { ref = await deps.gh('GET', `/repos/${repo}/git/ref/heads/${art.branch}`, null, env); }
    catch (e) { if (e.status !== 404) throw e; }
    if (ref && (!art.initial_sha || ref.object?.sha !== art.initial_sha)) return { outcome: 'blocked' };
    if (!isCurrent(day, now())) return { outcome: 'waiting' };
    if (repeatsArticle(doc(art), inventory.articles, jaccard)) return { outcome: DUPLICATE_REJECTED };
    if (!ref) {
      const pushed = await deps.withCheckout(async (dir) => {
        await writeFilesTo(dir, art.files);
        if (!(await deps.contentCheck(dir)).ok) throw new Error('Pre-push content check did not pass');
        for (const [rel, value] of Object.entries(art.files)) if (await readFile(path.join(dir, rel), 'utf8') !== value) throw new Error('Vetted content changed');
        if (!isCurrent(day, now())) return false;
        return deps.commitAndPush(dir, art.branch, `Draft: ${art.title}`, async (sha) => {
          await db.query('UPDATE articles SET initial_sha = $2 WHERE slug = $1', [art.slug, sha]);
        });
      }, { env });
      if (!pushed) return { outcome: 'waiting' };
    }
    await db.query('SELECT 1'); // Check the lock session before the external write.
    pr = await deps.gh('POST', `/repos/${repo}/pulls`, { title: `Article: ${art.title}`, head: art.branch, base: GH.BASE_BRANCH(env),
      body: 'Daily article. Private evidence, revision feedback and verdicts stay in the engine. Publication requires independent review and CI.' }, env);
  }
  if (!Number.isInteger(pr.number) || retiredArticlePr(pr.number) || (art.pr_number && pr.number !== art.pr_number) ||
      pr.head?.ref !== art.branch || pr.head.repo?.full_name !== repo || pr.base?.ref !== GH.BASE_BRANCH(env)) return { outcome: 'blocked' };
  await db.query('UPDATE articles SET pr_number = $2, pr_url = $3 WHERE slug = $1', [art.slug, pr.number, pr.html_url]);
  const initial = (await get(db, 'SELECT initial_sha FROM articles WHERE slug = $1', [art.slug])).initial_sha;
  const approved = await approval(db, pr, art.slug);
  if (pr.merged === true) {
    if (!pr.merge_commit_sha || !approved?.head_sha || approved.head_sha !== pr.head.sha || !await adoptRevision(db, art, pr, approved, initial)) return { outcome: 'held' };
    return { outcome: 'merged', sha: pr.merge_commit_sha };
  }
  // Once the revised files have been adopted, a reset to the original draft is also an owner edit.
  const revised = approved?.revision_files && Object.entries(approved.revision_files).every(([rel, text]) => art.files[rel] === text);
  const ownedHead = (sha) => Boolean(sha && (sha === approved?.head_sha || (!revised && sha === initial)));
  if (pr.state === 'closed') {
    return { outcome: pr.merged === false && ownedHead(pr.head.sha) ? 'rejected' : 'blocked' };
  }
  if (!ownedHead(pr.head.sha) || manualHold(pr) || await dailyReviewHold(pr, { env, deps })) return { outcome: 'held' };
  if (!await adoptRevision(db, art, pr, approved, initial)) return { outcome: 'blocked' };
  const evidenceCleared = async () => {
    const rows = await evidenceByIds(db, art.evidence_map.ids);
    return rows.length > 0 && rows.length === art.evidence_map.ids.length && rows.every((r) => cleared(r, env));
  };
  if (!await evidenceCleared()) return { outcome: 'blocked' };
  const duplicate = (inventory, files = art.files) => repeatsArticle(doc({ ...art, files }), inventory.articles.filter((a) => a.partner || a.pr !== pr.number), jaccard);
  const current = () => isCurrent(day, now());
  const rejectDuplicate = async (head) => await closeDailyPr(head, { db, env, deps, canClose: current }) ? DUPLICATE_REJECTED : 'blocked';
  if (duplicate(await loadInventory())) return { outcome: current() ? await rejectDuplicate(pr) : 'blocked' };
  // An article Nolan approved publishes exactly as he read it: no rewrite after approval.
  const result = await deps.gate({ db, env: { ...env, GATE_CI_TIMEOUT_MS: '0', AUTO_PUBLISH: 'true', ...(autoPublish(env) ? {} : { GATE_MAX_REVISIONS: '0' }) }, number: pr.number, dailySlug: art.slug,
    initialSha: initial, isCurrent: current,
    revisionAllowed: async (files) => !/acquisition\.com/i.test(Object.values(files).join('\n')) &&
      !duplicate(await deps.editorialInventory({ env }), files),
    mayMerge: async (fresh) => {
      if (!current()) return false;
      const verified = await approval(db, fresh, art.slug);
      if (!verified?.head_sha || verified.head_sha !== fresh.head.sha || !await adoptRevision(db, art, fresh, verified, initial)) return false;
      const latest = await deps.editorialInventory({ env });
      if (!current()) return false;
      if (duplicate(latest)) return rejectDuplicate(fresh);
      if (await dailyReviewHold(fresh, { env, deps }) || !await evidenceCleared()) return false;
      await db.query('SELECT 1');
      return current();
    }, deps });
  if (result?.outcome === 'approved') {
    const fresh = await findPr({ ...art, pr_number: pr.number }, { deps, env });
    if (fresh?.number !== pr.number || fresh.head?.ref !== art.branch || fresh.head.repo?.full_name !== repo || fresh.base?.ref !== GH.BASE_BRANCH(env)) return { outcome: 'blocked' };
    const verified = await approval(db, fresh, art.slug);
    if (!verified?.head_sha || verified.head_sha !== fresh.head.sha) return { outcome: 'blocked' };
    if (!await adoptRevision(db, art, fresh, verified, initial)) return { outcome: 'blocked' };
  }
  return result || { outcome: 'blocked' };
}

export async function publicationStatus(db, now = new Date()) {
  const today = todayNY(now);
  const first = (await get(db, "SELECT day FROM publication_days ORDER BY day LIMIT 1"))?.day;
  const history = (await db.query('SELECT day, slug, outcome, live_day, live_at, merge_sha FROM publication_days WHERE day >= $1 ORDER BY day DESC', [
    new Date(Date.parse(today) - 31 * 86400_000).toISOString().slice(0, 10)
  ])).rows;
  const iso = (d) => (typeof d === 'string' ? d : d?.toISOString().slice(0, 10));
  const live = new Set(history.map((r) => iso(r.live_day)).filter(Boolean));
  const days = [];
  for (let i = 0; i <= 30; i++) {
    const day = new Date(Date.parse(today) - i * 86400_000).toISOString().slice(0, 10);
    if (!first || day < iso(first)) break;
    const row = history.find((r) => iso(r.day) === day);
    const post = history.find((r) => iso(r.live_day) === day);
    days.push({ day, outcome: live.has(day) ? 'live' : i ? 'missed' : (row?.outcome || 'waiting'), ...(post ? { slug: post.slug, liveAt: post.live_at, mergeSha: post.merge_sha } : {}) });
  }
  return { days, awaiting: history.filter((r) => r.slug && !r.live_day).map((r) => ({ day: iso(r.day), outcome: r.outcome })),
    reserve: Number((await get(db, "SELECT COUNT(*)::int AS n FROM articles WHERE status = 'vetted' AND branch IS NULL")).n), target: RESERVE_TARGET };
}

// One alert per newly waiting article. Titles stay out of it: drafts are private until approved.
async function askForApproval({ db, deps, env }) {
  const waiting = (await db.query("SELECT slug FROM articles WHERE status = 'vetted' AND approved_at IS NULL AND status_reason IS NULL")).rows;
  if (!waiting.length) return;
  await deps.alert({ title: 'Website articles are waiting for your approval', label: 'needs-review',
    body: 'A new article passed its checks and will not publish until you approve it. List, read and approve with `node engine/scripts/articles.mjs`.' }, env);
  for (const { slug } of waiting) await db.query("UPDATE articles SET status_reason = 'Waiting for owner approval' WHERE slug = $1", [slug]);
}

export async function run({ db, slot = new Date(), now = () => new Date(), env = process.env, log = console, deps: d = {} }) {
  const day = todayNY(slot);
  if (!isCurrent(day, now())) return { skipped: 'outside daily slot' };
  const deps = depsFor(d);
  await db.query('INSERT INTO publication_days (day) VALUES ($1) ON CONFLICT (day) DO NOTHING', [day]);
  if (!GH.githubConfigured(env) || !clearedSources(env).size || env.PRESTYJ_EDITORIAL_INVENTORY !== 'github') return unavailable('editorial automation not configured or paused');
  let inventory;
  const loadInventory = async () => (inventory ||= await deps.editorialInventory({ env }));
  const auto = autoPublish(env);
  const args = { db, day, env, deps, log, now, loadInventory };
  const status = await publicationStatus(db, now());
  if (!auto) await askForApproval(args);
  if (auto && status.days.slice(1, 3).length === 2 && status.days.slice(1, 3).every((d) => d.outcome === 'missed')) {
    const notified = await get(db, 'SELECT day FROM publication_days WHERE alerted = TRUE AND day >= $1 LIMIT 1', [status.days[2].day]);
    if (!notified) {
      await deps.alert({ title: 'Bookin daily publication needs attention', label: 'engine-alert', body: 'Two consecutive Eastern days passed without a verified live article. Inspect authenticated engine status for the current reservation, providers, and CI. No drafts or evidence are included here.' }, env);
      await db.query('UPDATE publication_days SET alerted = TRUE WHERE day = $1', [day]);
    }
  }
  for (let checked = 0; isCurrent(day, now());) {
    if (await get(db, 'SELECT day FROM publication_days WHERE live_day = $1', [day])) {
      const filled = await replenish(args);
      if (filled) continue;
      return { outcome: 'live' };
    }
    // Count publication attempts, not reservations; replenish has its own persisted budget.
    if (checked >= RESERVE_TARGET + 2) break;
    let reserved = await get(db, 'SELECT * FROM publication_days WHERE slug IS NOT NULL AND live_at IS NULL ORDER BY day LIMIT 1');
    let art;
    if (reserved) {
      art = await get(db, 'SELECT * FROM articles WHERE slug = $1', [reserved.slug]);
    } else {
      art = await get(db, `SELECT * FROM articles WHERE status = 'vetted' AND branch IS NULL ${auto ? '' : 'AND approved_at IS NOT NULL'} ORDER BY created_at, slug LIMIT 1`);
      if (!art) {
        if (await replenish(args)) continue;
        if (!auto) await askForApproval(args);
        return unavailable(auto ? 'no vetted article' : 'no article approved by the owner');
      }
      // Persist identity before any GitHub operation, including a branch push.
      const branch = `engine/daily-${day}-${art.slug}`;
      await transaction(db, async () => {
        await db.query('UPDATE articles SET branch = $2 WHERE slug = $1 AND branch IS NULL', [art.slug, branch]);
        await db.query("UPDATE publication_days SET slug = $2, outcome = 'reserved' WHERE day = $1 AND slug IS NULL AND live_at IS NULL", [day, art.slug]);
      });
      art.branch = branch;
      reserved = { day };
    }
    if (!auto && !art?.approved_at && !reserved.merge_sha) return unavailable('waiting for owner approval');
    if (!isCurrent(day, now())) break;
    if (!art?.branch) throw new Error('Reservation is missing its owned branch');
    checked++;
    const result = reserved.merge_sha ? { outcome: 'merged', sha: reserved.merge_sha } : await publishDraft(art, args);
    if (['rejected', DUPLICATE_REJECTED].includes(result.outcome)) {
      const released = await transaction(db, async () => {
        const row = await get(db, `UPDATE publication_days SET slug = NULL, outcome = $3
          WHERE day = $1 AND slug = $2 AND live_at IS NULL AND merge_sha IS NULL RETURNING day`, [reserved.day, art.slug, result.outcome]);
        if (!row) return false;
        const reason = result.why || (result.outcome === DUPLICATE_REJECTED ? 'Duplicate editorial coverage' : 'Owned PR closed without merging');
        await db.query("UPDATE articles SET status = 'rejected_quality', status_reason = $2, updated_at = now() WHERE slug = $1 AND status <> 'published'", [art.slug, reason]);
        await db.query("UPDATE accomplishments SET status = 'rejected_quality', status_reason = $2, updated_at = now() WHERE article_slug = $1 AND status <> 'published'", [art.slug, reason]);
        return true;
      });
      if (!released) return unavailable('reservation changed during rejection');
      inventory = undefined;
      continue;
    }
    if (result.outcome === 'merged') {
      await db.query("UPDATE publication_days SET outcome = 'merged', merge_sha = $2 WHERE day = $1", [reserved.day, result.sha]);
      if (!await deps.observeLive(art.slug, { env })) return unavailable('awaiting public deployment');
      const observed = now();
      await transaction(db, async () => {
        await db.query("UPDATE publication_days SET outcome = 'live', live_at = $2, live_day = $3 WHERE day = $1 AND live_at IS NULL", [reserved.day, observed, todayNY(observed)]);
        await db.query("UPDATE articles SET status = 'published' WHERE slug = $1", [art.slug]);
        await db.query("UPDATE accomplishments SET status = 'published' WHERE article_slug = $1", [art.slug]);
      });
      inventory = undefined;
      continue;
    }
    await db.query('UPDATE publication_days SET outcome = $2 WHERE day = $1', [reserved.day, result.outcome]);
    if (['approved', 'held'].includes(result.outcome)) await replenish(args);
    return unavailable(result.outcome);
  }
  return unavailable('resume current slot');
}
