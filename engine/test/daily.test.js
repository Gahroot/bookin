import test from 'node:test';
import assert from 'node:assert/strict';
import { JOBS } from '../src/jobs.js';
import { createScheduler, nextSlot, lastSlot } from '../src/scheduler.js';
import { todayNY } from '../src/db.js';
import { observeLive, publicationStatus } from '../src/jobs/daily.js';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseDoc, serializeDoc, setDraft } from '../src/content.js';
import { writeFilesTo } from '../src/jobs/draft.js';
import { EDITOR_DIMS, EDITOR_SYSTEM, FACT_SYSTEM } from '../src/jobs/gate.js';
import { fixtureRepo, realContentCheck } from './fixture.js';
import { insertEvidence } from '../src/evidence.js';
import { memDb } from './helpers.js';

const env = { GITHUB_TOKEN: 'fixture', GITHUB_REPO: 'Gahroot/bookin', AUTO_PUBLISH: 'true', EDITORIAL_PUBLIC_SOURCES: 'owner', PRESTYJ_EDITORIAL_INVENTORY: 'github' };
const quiet = { log() {}, error() {} };
const inject = async (db, slug, number) => {
  await insertEvidence(db, [{ id: slug, source_id: 'owner', kind: 'github-commit', public: true, text: 'fixture evidence', ref: `ref-${slug}` }]);
  const files = { [`content/articles/${slug}.md`]: serializeDoc({ slug, title: `Original ${slug}`, status: 'draft', evidence: [{ id: 'E1', ref: `ref-${slug}` }] }, 'Private fixture only.') };
  await db.query(`INSERT INTO articles (slug,title,status,files,evidence_map,created_at) VALUES ($1,$1,'vetted',$2,$3,$4)`,
    [slug, JSON.stringify(files), JSON.stringify({ ids: [slug] }), new Date(Date.UTC(2026, 0, number))]);
};

function services() {
  const pulls = new Map(), inputs = new Map(), merges = [], alerts = [];
  const ops = { pulls, merges, alerts, outage: false, siteReady: true, reject: '', manualHold: '', loseResponse: false };
  const makePr = (head, title, number) => ({ number, title, state: 'open', merged: false, draft: false, labels: [], base: { ref: 'master' }, head: { ref: head, sha: `${head}-initial`, repo: { full_name: env.GITHUB_REPO } } });
  ops.deps = {
    editorialInventory: async () => ({ articles: [], projects: [] }),
    contentCheck: async () => ({ ok: true }),
    withCheckout: async (fn) => {
      const { mkdtemp, rm } = await import('node:fs/promises');
      const dir = await mkdtemp('/tmp/bookin-schedule-');
      try { return await fn(dir); } finally { await rm(dir, { recursive: true, force: true }); }
    },
    commitAndPush: async (_dir, branch, _msg, beforePush) => { assert.ok(!inputs.has(branch)); await beforePush(`${branch}-initial`); inputs.set(branch, `${branch}-initial`); return true; },
    alert: async (issue) => alerts.push(issue),
    observeLive: async () => ops.siteReady,
    gh: async (method, route, body) => {
      if (ops.outage) throw new Error('fixture outage');
      if (route.includes('state=all&')) return [...pulls.values()].filter((p) => route.endsWith(encodeURIComponent(`Gahroot:${p.head.ref}`)));
      if (route.includes('/git/ref/')) {
        const ref = route.split('/git/ref/heads/')[1];
        if (inputs.has(ref)) return { object: { sha: inputs.get(ref) } };
        throw Object.assign(new Error('missing'), { status: 404 });
      }
      if (method === 'POST' && route.endsWith('/pulls')) {
        const p = makePr(body.head, body.title, pulls.size + 100);
        if (body.title.endsWith(ops.manualHold || '\0')) p.labels = [{ name: 'hold' }];
        pulls.set(p.number, p);
        return p;
      }
      if (route.includes('/reviews?')) return [];
      if (method === 'GET' && /\/pulls\/\d+$/.test(route)) return pulls.get(Number(route.split('/').at(-1)));
      assert.fail(`${method} ${route}`);
    },
    gate: async ({ db, number, dailySlug, mayMerge }) => {
      const p = pulls.get(number);
      if (p.title.endsWith(ops.reject || '\0')) { p.state = 'closed'; return { outcome: 'rejected' }; }
      assert.equal(p.state, 'open');
      const sha = `squash-${number}`;
      await db.query("INSERT INTO gate_results (pr_number, head_sha, slugs, outcome) VALUES ($1,$2,$3,'approved')", [number, p.head.sha, dailySlug]);
      if (await mayMerge(p) !== true) return { outcome: 'blocked' };
      Object.assign(p, { state: 'closed', merged: true, merge_commit_sha: sha });
      merges.push(p);
      if (ops.loseResponse) { ops.loseResponse = false; throw new Error('connection lost after GitHub accepted merge'); }
      return { outcome: 'merged', sha };
    },
  };
  return ops;
}

function harness(db, ops, initial, lock, overrides = {}) {
  let date = new Date(initial);
  const clock = () => date;
  const boot = () => createScheduler({ db, jobs: { draft: JOBS.draft }, now: clock, ctx: { env: { ...env, ...overrides }, deps: ops.deps }, log: quiet, retry: { tries: 1 }, lock });
  let scheduler = boot();
  return { clock, boot, replay: (slot) => scheduler.runJob('draft', slot, true), async tick(iso, restart = false) { date = new Date(iso); if (restart) scheduler = boot(); return scheduler.tick(); } };
}

test('real daily job: seven unique live days, including fall DST weekend and restarts', async () => {
  const db = await memDb(), ops = services();
  const week = ['2026-10-27T08:00Z', '2026-10-28T08:00Z', '2026-10-29T08:00Z', '2026-10-30T08:00Z', '2026-10-31T08:00Z', '2026-11-01T09:00Z', '2026-11-02T09:00Z'];
  const h = harness(db, ops, week[0]);
  for (let i = 0; i < week.length; i++) {
    await inject(db, `article-${i}`, i + 1);
    await h.tick(week[i], true);
    assert.deepEqual(await h.tick(new Date(+new Date(week[i]) + 3_600_000), true), []);
    assert.equal(ops.merges.length, i + 1);
  }
  const s = await publicationStatus(db, h.clock());
  assert.deepEqual(s.days.map((d) => d.day), week.map((d) => todayNY(new Date(d))).reverse());
  assert.ok(s.days.every((d) => d.outcome === 'live' && d.mergeSha));
  assert.equal(new Set(s.days.map((d) => d.slug)).size, 7);
  const spring = new Date('2026-03-08T07:30Z');
  assert.equal(nextSlot(JOBS.draft.schedule, spring).toISOString(), '2026-03-08T08:00:00.000Z');
  assert.equal(lastSlot(JOBS.draft.schedule, new Date('2026-11-01T08:45Z')).toISOString(), '2026-10-31T08:00:00.000Z');
});

test('outage, rejected PR, lost merge response and delayed deploy: retry current day, never burst', async () => {
  const db = await memDb(), ops = services();
  for (const [i, slug] of ['bad', 'first', 'second', 'third'].entries()) await inject(db, slug, i + 1);
  ops.outage = true; ops.reject = 'bad';
  const h = harness(db, ops, '2026-12-17T09:00Z');
  await h.tick('2026-12-17T09:00Z');
  assert.equal(ops.merges.length, 0);
  ops.outage = false;
  await h.tick('2026-12-17T09:15Z', true);
  assert.equal(ops.merges.length, 1, 'rejected item was replaced on the same day');
  ops.siteReady = false; ops.loseResponse = true;
  await h.tick('2026-12-19T15:00Z', true);
  assert.equal(ops.merges.length, 2, 'only one merge after the skipped Friday');
  await h.tick('2026-12-19T15:15Z', true);
  assert.equal(ops.merges.length, 2, 'unobserved deployment blocks another merge');
  ops.siteReady = true;
  await h.tick('2026-12-20T09:00Z', true);
  const s = await publicationStatus(db, h.clock());
  assert.deepEqual(s.days.map((d) => [d.day,d.outcome]), [['2026-12-20','live'],['2026-12-19','missed'],['2026-12-18','missed'],['2026-12-17','live']]);
  assert.equal(s.days[0].slug, 'second');
  assert.equal(ops.merges.length, 2, 'Sunday receives the delayed post, not a second post');
  assert.equal(ops.alerts.length, 1, 'alert only after the second missed day');
  await h.tick('2026-12-21T09:00Z', true);
  assert.equal(ops.merges.length, 3);
});

test('manual hold keeps the existing PR untouched across a restart', async () => {
  const db = await memDb(), ops = services();
  ops.manualHold = 'first';
  await inject(db, 'first', 1);
  await inject(db, 'second', 2);
  const h = harness(db, ops, '2026-12-17T09:00Z');
  await h.tick('2026-12-17T09:00Z');
  await h.tick('2026-12-17T09:15Z', true);
  assert.equal(ops.pulls.size, 1);
  assert.equal([...ops.pulls.values()][0].state, 'open');
  assert.equal(ops.merges.length, 0);
});

test('public verification requires a rendered page, self canonical, and exact sitemap URL', async () => {
  const url = 'https://nolangrout.com/writing/owner-note';
  const verify = (canonical, sitemap, status = 200) => observeLive('owner-note', {env: {}, fetchImpl: async (u) => u.endsWith('/sitemap.xml') ? new Response(sitemap) : new Response(`<h1>Note</h1><link rel="canonical" href="${canonical}">`, {status})});
  assert.equal(await verify(url, `<loc>${url}</loc>`), true);
  assert.equal(await verify(`${url}-different`, `<loc>${url}</loc>`), false);
  assert.equal(await verify(url, `<loc>${url}-different</loc>`), false);
  assert.equal(await verify(url, `<loc>${url}</loc>`, 404), false);
  await assert.rejects(verify(url, `<loc>${url}</loc>`, 503));
});

const incident = '2026-12-17T09:00Z';
const candidate = {
  rejected: ['fixture-editor', 'shipping-business-software-with-ai-agents'],
  duplicate: ['fixture-duplicate', 'first-chatgpt-workflow-for-a-small-business'],
  fallback: ['fixture-fallback', 'portfolio-risk-review-in-minutes-with-chatgpt'],
};

async function vettedFixture(db, [slug, seed], order, opening) {
  const raw = await readFile(new URL(`../../content/articles/${seed}.md`, import.meta.url), 'utf8');
  const { data, body } = parseDoc(raw);
  const evidence = data.evidence.map((e) => ({ ...e, ref: `fixture/${slug}-${e.id}`, url: e.url || `https://example.test/${slug}/${e.id}`, public: true }));
  await insertEvidence(db, evidence.map((e) => ({ ...e, id: e.ref, source_id: 'owner', text: `${e.title}\n${data.claims.filter((c) => c.evidence.includes(e.id)).map((c) => c.text).join('\n')}` })));
  const files = { [`content/articles/${slug}.md`]: setDraft(serializeDoc({ ...data, slug, evidence }, opening ? `${opening}\n\n${body}` : body)) };
  for (const channel of ['linkedin', 'youtube']) {
    files[`content/social/${slug}/${channel}.md`] = serializeDoc({ source_article: slug, status: 'draft', hook: 'A practical owner decision' }, 'Decide what the team can verify before expanding the workflow.');
  }
  await db.query(`INSERT INTO articles (slug,title,status,files,evidence_map,created_at) VALUES ($1,$1,'vetted',$2,$3,$4)`,
    [slug, JSON.stringify(files), JSON.stringify({ ids: evidence.map((e) => e.ref) }), new Date(Date.UTC(2026, 0, order))]);
  return data.claims.map(({ text }) => text);
}

// Fake the boundaries, not the editorial or merge decision.
function editorialServices({ duplicates = [candidate.duplicate[0]], scores = new Map(), unlisted = new Map(),
  beforeEditor = async () => {}, onCheck = () => {}, confirmClose = true, reviews = () => [], revise, changedScores, pending = false, covered = [], afterPush = () => {} } = {}) {
  const refs = new Map(), pages = new Map(), pulls = new Map(), heads = new Map();
  const pushes = [], closes = [], mergeRequests = [], previews = [], checkRequests = [], factCalls = [], alerts = [];
  const lateChecks = new Set();
  const check = (sha) => ({ name: 'check', head_sha: sha, app: { slug: 'github-actions' }, status: 'completed', conclusion: 'success' });
  const deps = {
    editorialInventory: async () => ({ articles: [...duplicates.map((slug) => ({ slug, partner: true })), ...covered], projects: [] }),
    withCheckout: async (fn, { branch } = {}) => {
      const fx = await fixtureRepo();
      try {
        if (branch) {
          const ref = refs.get(branch);
          assert.ok(ref, branch);
          heads.set(fx.dir, ref.sha);
          await writeFilesTo(fx.dir, ref.files);
        }
        return await fn(fx.dir);
      } finally { heads.delete(fx.dir); await fx.cleanup(); }
    },
    headSha: async (dir) => heads.get(dir),
    contentCheck: async (dir) => {
      const result = await realContentCheck(dir);
      assert.ok(result.ok, result.detail);
      return result;
    },
    commitAndPush: async (dir, branch, message, beforePush) => {
      const approved = refs.has(branch);
      assert.equal(message.startsWith('Auto-approve'), approved);
      const slug = branch.replace(/^engine\/daily-\d{4}-\d{2}-\d{2}-/, '');
      const rel = `content/articles/${slug}.md`;
      const files = Object.fromEntries(await Promise.all([rel, ...['linkedin', 'youtube'].map((name) => `content/social/${slug}/${name}.md`)].map(async (file) => [file, await readFile(path.join(dir, file), 'utf8')])));
      const sha = createHash('sha1').update(JSON.stringify([branch, message, refs.get(branch)?.sha, files])).digest('hex');
      assert.equal(parseDoc(files[rel]).data.status, approved ? 'approved' : 'draft');
      await beforePush(sha);
      refs.set(branch, { sha, files, slug });
      heads.set(dir, sha);
      pushes.push({ slug, sha, approved });
      afterPush({ slug, sha, approved });
      return true;
    },
    completeJson: async () => assert.fail('Unexpected writer call'),
    complete: async (system, prompt) => {
      if (system === FACT_SYSTEM) {
        const items = JSON.parse(prompt.split('Claims with their evidence:\n')[1].split('\n\nAll listed')[0]);
        assert.ok(items.length && items.every((i) => i.evidence.every((text) => text.startsWith('[public]') && text.includes(i.claim))));
        factCalls.push(items.map(({ claim }) => claim));
        const slug = [...refs.values()].find(({ slug, files }) => prompt.includes(parseDoc(files[`content/articles/${slug}.md`]).data.title))?.slug;
        return JSON.stringify({ verdicts: items.map(({ index }) => ({ index, verdict: 'supported', reason: 'Fixture evidence supports the claim' })), unlisted: prompt.includes(inventedAttribution) || !revise ? unlisted.get(slug) || [] : [], confidential: [] });
      }
      if (revise && system !== EDITOR_SYSTEM) return JSON.stringify(await revise(prompt));
      assert.equal(system, EDITOR_SYSTEM);
      const slug = [...refs.values()].find(({ slug, files }) => prompt.includes(parseDoc(files[`content/articles/${slug}.md`]).data.title))?.slug;
      assert.ok(slug, 'editor received the article');
      await beforeEditor(slug);
      const values = (prompt.includes('Before I widen access') && changedScores) || scores.get(slug) || [9, 9, 9, 9];
      return JSON.stringify({ ...Object.fromEntries(EDITOR_DIMS.map((dim, i) => [dim, { score: values[i], reason: 'Private fixture verdict' }])), advice: ['Move the decision about expanding access to the opening'] });
    },
    alert: async (issue) => alerts.push(issue),
    observeLive: async (slug, opts) => {
      previews.push(slug);
      const url = `https://nolangrout.com/writing/${slug}`;
      return observeLive(slug, { ...opts, fetchImpl: async (u) => {
        if (u.endsWith('/sitemap.xml')) return new Response([...pages.values()].map((link) => `<loc>${link}</loc>`).join(''));
        return pages.has(slug) ? new Response(`<h1>Fixture</h1><link rel="canonical" href="${url}">`) : new Response('', { status: 404 });
      } });
    },
    gh: async (method, route, body) => {
      const routePath = route.replace(`/repos/${env.GITHUB_REPO}`, '');
      const prView = (pr) => ({ ...pr, head: { ref: pr.branch, sha: refs.get(pr.branch).sha, repo: { full_name: env.GITHUB_REPO } } });
      if (method === 'GET' && routePath.startsWith('/pulls?state=all&')) {
        const head = new URLSearchParams(routePath.split('?')[1]).get('head');
        return [...pulls.values()].filter((p) => head === `Gahroot:${p.branch}`).map(prView);
      }
      if (method === 'GET' && routePath === '/pulls?state=open&per_page=100') return [...pulls.values()].filter((p) => p.state === 'open').map(prView);
      if (method === 'GET' && routePath.startsWith('/git/ref/heads/')) {
        const ref = refs.get(routePath.slice('/git/ref/heads/'.length));
        if (ref) return { object: { sha: ref.sha } };
        throw Object.assign(new Error('Fixture ref missing'), { status: 404 });
      }
      if (method === 'POST' && routePath === '/pulls') {
        assert.ok(refs.has(body.head));
        const number = pulls.size + 100;
        const pr = { number, branch: body.head, title: body.title, state: 'open', merged: false, labels: [], draft: false, base: { ref: body.base } };
        pulls.set(number, pr);
        return prView(pr);
      }
      const ci = /^\/commits\/([^/]+)\/check-runs\?/.exec(routePath);
      if (method === 'GET' && ci) {
        const sha = ci[1];
        checkRequests.push(sha);
        onCheck([...refs.values()].find((ref) => ref.sha === sha)?.slug);
        return { check_runs: (!pending && pushes.some((p) => p.sha === sha && p.approved)) || lateChecks.has(sha) ? [check(sha)] : [] };
      }
      const endpoint = /^\/(?:pulls|issues)\/(\d+)(.*)$/.exec(routePath);
      assert.ok(endpoint, `${method} ${routePath}`);
      const pr = pulls.get(Number(endpoint[1]));
      assert.ok(pr);
      const suffix = endpoint[2];
      const ref = refs.get(pr.branch);
      if (method === 'GET' && suffix === '') return prView(pr);
      if (method === 'GET' && suffix.startsWith('/reviews?')) return reviews(ref.slug);
      if (method === 'GET' && suffix.startsWith('/files?')) return Object.keys(ref.files).map((filename) => ({ filename, status: 'added' }));
      if (method === 'POST' && suffix === '/comments') {
        assert.doesNotMatch(body.body, /Private fixture verdict|Fixture evidence/);
        return {};
      }
      if (method === 'PATCH' && suffix === '') {
        assert.equal(body.state, 'closed');
        assert.equal(pr.state, 'open');
        if (!confirmClose) return prView(pr);
        pr.state = 'closed';
        closes.push(ref.slug);
        return prView(pr);
      }
      if (method === 'PUT' && suffix === '/merge') {
        mergeRequests.push({ slug: ref.slug, sha: body.sha });
        assert.equal(pr.state, 'open');
        assert.equal(body.merge_method, 'squash');
        assert.equal(body.sha, ref.sha);
        assert.ok(checkRequests.includes(ref.sha));
        pr.state = 'closed';
        pr.merged = true;
        pr.merge_commit_sha = `squash-${pr.number}`;
        pages.set(ref.slug, `https://nolangrout.com/writing/${ref.slug}`);
        return { merged: true, sha: pr.merge_commit_sha };
      }
      assert.fail(`${method} ${routePath}`);
    }
  };
  const errors = [];
  for (const [name, fn] of Object.entries(deps)) deps[name] = async (...args) => {
    try { return await fn(...args); } catch (e) { if (e.status !== 404) errors.push(e); throw e; }
  };
  return { deps, refs, pushes, closes, mergeRequests, previews, checkRequests, factCalls, alerts, errors, lateChecks };
}

const lowScores = [7, 5, 5, 2];

test('final editor rejection and duplicate leave time for the last vetted article in the same tick', async () => {
  const db = await memDb();
  const entered = Promise.withResolvers(), resume = Promise.withResolvers();
  const ops = editorialServices({ scores: new Map([[candidate.rejected[0], lowScores]]),
    unlisted: new Map([[candidate.rejected[0], ['Fixture: a client attribution was not covered by a claim']]]), beforeEditor: async (slug) => {
    if (slug === candidate.rejected[0]) { entered.resolve(); await resume.promise; }
  } });
  const claimsByCandidate = {};
  for (const [i, [name, item]] of Object.entries(candidate).entries()) {
    claimsByCandidate[name] = await vettedFixture(db, item, i + 1);
  }
  const holders = new Set(), contended = [];
  const lock = async (pool, name, fn) => {
    if (holders.has(name)) { contended.push(name); return { skipped: 'locked' }; }
    holders.add(name);
    try { return await fn(pool); } finally { holders.delete(name); }
  };
  const h = harness(db, ops, incident, lock, { GATE_MAX_REVISIONS: '0' });
  const active = h.tick(incident);
  try {
    await Promise.race([entered.promise, active.then(() => assert.fail(ops.errors.map((e) => e.stack).join('\n') || 'editor pause not reached'))]);
    assert.deepEqual(await h.tick(incident), [], 'overlapping tick on the same scheduler');
    assert.deepEqual(await h.boot().tick(), [], 'replica cannot enter the active slot');
    assert.deepEqual(contended, ['draft']);
    assert.deepEqual((await db.query('SELECT status FROM job_runs WHERE job = $1', ['draft'])).rows, [{ status: 'running' }]);
    assert.deepEqual(ops.mergeRequests, []);
  } finally {
    resume.resolve();
    assert.deepEqual(await active, ['draft']);
  }
  const rejected = (await db.query("SELECT * FROM gate_results WHERE outcome = 'rejected'")).rows[0];
  assert.ok(rejected, ops.errors.map((e) => e.stack).join('\n') || 'expected a recorded editor rejection');
  assert.equal(rejected.editor[candidate.rejected[0]].average, 4.8);
  assert.deepEqual(EDITOR_DIMS.map((dim) => rejected.editor[candidate.rejected[0]].scores[dim].score), lowScores);
  assert.equal(rejected.verdicts.length, 6);
  assert.ok(rejected.verdicts.every((v) => v.verdict === 'supported'));
  assert.deepEqual(rejected.checks.filter((c) => !c.ok).map((c) => c.name),
    [`fact-check (${candidate.rejected[0]})`, `editor (${candidate.rejected[0]})`]);
  assert.match(rejected.checks.find((c) => c.name.startsWith('fact-check')).detail, /1 uncovered statement/);
  assert.deepEqual(ops.closes, [candidate.rejected[0]]);
  assert.ok(!ops.pushes.some((p) => p.slug === candidate.duplicate[0]));
  assert.equal((await db.query('SELECT status FROM articles WHERE slug = $1', [candidate.duplicate[0]])).rows[0].status, 'rejected_quality');
  const fallback = ops.pushes.find((p) => p.slug === candidate.fallback[0] && p.approved);
  assert.ok(fallback, ops.errors.map((e) => e.stack).join('\n') || 'the last vetted article must be checked without waiting for a retry');
  assert.deepEqual(ops.factCalls, [claimsByCandidate.rejected, claimsByCandidate.fallback]);
  assert.deepEqual(ops.checkRequests, [fallback.sha]);
  assert.deepEqual(ops.errors, []);
  assert.ok(!ops.pushes.some((p) => p.slug === candidate.rejected[0] && p.approved));
  ops.lateChecks.add(rejected.head_sha);
  assert.deepEqual(await h.tick('2026-12-17T09:15Z', true), []);
  assert.deepEqual(await h.tick('2026-12-18T08:59Z', true), []);
  assert.deepEqual(await h.replay(new Date(incident)), { skipped: 'expired' });
  assert.deepEqual(ops.checkRequests, [fallback.sha], 'late green CI on the rejected head is never consulted');
  assert.deepEqual(ops.mergeRequests, [{ slug: fallback.slug, sha: fallback.sha }]);
  assert.deepEqual(ops.previews, [fallback.slug]);
  assert.deepEqual((await db.query('SELECT slug, outcome FROM publication_days WHERE live_day = $1', ['2026-12-17'])).rows,
    [{ slug: fallback.slug, outcome: 'live' }]);
});

test('exhausted reserve defers without a merge, caps generation, pages once and recovers at 4 a.m. Eastern', async () => {
  const db = await memDb();
  const all = Object.values(candidate);
  const ops = editorialServices({ duplicates: all.map(([slug]) => slug) });
  for (const [i, item] of all.entries()) await vettedFixture(db, item, i + 1);
  const h = harness(db, ops, incident);
  for (const n of [1, 2, 3]) {
    await db.query(`INSERT INTO accomplishments (fingerprint,title,evidence_ids,exec_score,editorial_intent)
      VALUES ($1,$1,'[]',8,$1)`, [`uncleared-${n}`]);
  }
  await h.tick(incident);
  assert.deepEqual((await db.query('SELECT status FROM articles ORDER BY created_at')).rows,
    all.map(() => ({ status: 'rejected_quality' })));
  await h.tick('2026-12-17T09:15Z', true);
  assert.deepEqual((await db.query('SELECT generated, slug, merge_sha FROM publication_days WHERE day = $1', ['2026-12-17'])).rows,
    [{ generated: 2, slug: null, merge_sha: null }]);
  assert.deepEqual((await db.query('SELECT status FROM accomplishments ORDER BY id')).rows,
    [{ status: 'rejected_quality' }, { status: 'rejected_quality' }, { status: 'open' }]);
  assert.deepEqual(ops.pushes, []);
  assert.deepEqual(ops.mergeRequests, []);
  await h.tick('2026-12-18T09:00Z', true);
  assert.deepEqual(ops.alerts, []);
  await h.tick('2026-12-19T09:00Z', true);
  await h.tick('2026-12-19T09:15Z', true);
  assert.equal(ops.alerts.length, 1);
  assert.match(ops.alerts[0].body, /Two consecutive Eastern days/);
  const recovery = ['fixture-recovery', candidate.fallback[1]];
  await vettedFixture(db, recovery, 4);
  assert.deepEqual(await h.tick('2026-12-20T08:59Z', true), []);
  assert.equal(nextSlot(JOBS.draft.schedule, h.clock()).toISOString(), '2026-12-20T09:00:00.000Z');
  assert.deepEqual(await h.tick('2026-12-20T09:00Z', true), ['draft']);
  assert.deepEqual(ops.mergeRequests.map(({ slug }) => slug), [recovery[0]], ops.errors.map((e) => e.stack).join('\n'));
  assert.equal(ops.alerts.length, 1);
  assert.deepEqual((await publicationStatus(db, h.clock())).days.map(({ day, outcome }) => [day, outcome]),
    [['2026-12-20', 'live'], ['2026-12-19', 'missed'], ['2026-12-18', 'missed'], ['2026-12-17', 'missed']]);
});

for (const guard of ['confirmed close', 'unconfirmed close', 'review hold']) {
  test(`a duplicate first seen after green CI: ${guard}`, async () => {
    const db = await memDb(), duplicates = [];
    const original = candidate.duplicate[0], alternate = candidate.fallback[0];
    const ops = editorialServices({ duplicates,
      onCheck: (slug) => { if (slug === original) duplicates.push(slug); },
      confirmClose: guard !== 'unconfirmed close',
      reviews: (slug) => guard === 'review hold' && slug === original && duplicates.length
        ? [{ state: 'CHANGES_REQUESTED', user: { login: 'owner' } }] : [],
    });
    await vettedFixture(db, candidate.duplicate, 1);
    await vettedFixture(db, candidate.fallback, 2);
    const h = harness(db, ops, incident);
    await h.tick(incident);
    assert.deepEqual(ops.errors, []);
    const [approved] = (await db.query("SELECT head_sha FROM gate_results WHERE slugs = $1 AND outcome = 'approved'", [original])).rows;
    assert.equal(ops.checkRequests[0], approved.head_sha);
    const [day] = (await db.query('SELECT slug, outcome, merge_sha, live_at FROM publication_days')).rows;
    const [first] = (await db.query('SELECT status, pr_number FROM articles WHERE slug = $1', [original])).rows;
    assert.equal(first.pr_number, 100, 'retain the rejected or held article’s PR identity');
    if (guard === 'confirmed close') {
      assert.deepEqual(ops.closes, [original]);
      assert.deepEqual(ops.mergeRequests.map(({ slug }) => slug), [alternate]);
      assert.equal(first.status, 'rejected_quality');
      assert.equal(day.slug, alternate);
      assert.equal(day.outcome, 'live');
      assert.equal(day.merge_sha, 'squash-101');
      assert.ok(day.live_at);
    } else {
      assert.deepEqual(ops.closes, []);
      assert.deepEqual(ops.mergeRequests, []);
      assert.equal(first.status, 'vetted');
      assert.deepEqual(day, { slug: original, outcome: 'blocked', merge_sha: null, live_at: null });
      await h.tick('2026-12-17T09:15Z', true);
      assert.deepEqual(ops.mergeRequests, []);
      assert.ok(ops.pushes.every(({ slug }) => slug === original));
    }
  });
}

const dec21 = '2026-12-21T09:10Z';
const uncoveredClient = 'Fixture: the named client attribution has no public evidence';
const inventedAttribution = 'Triten commissioned this collections review.';

function reviseFromReview(prompt) {
  assert.match(prompt, /scored 2\/10: Private fixture verdict/);
  assert.match(prompt, /Move the decision about expanding access to the opening/);
  assert.ok(prompt.includes(uncoveredClient));
  const raw = JSON.parse(prompt.split('Previous draft JSON:\n')[1]);
  assert.ok(raw.body.startsWith(inventedAttribution));
  const opening = 'Before I widen access, I ask who can reverse a decision when the source is wrong. I keep that call with the business owner. If no one can name the evidence they would trust more, I leave the existing review in place.';
  raw.body = `${opening}\n\n${raw.body.split('\n\n').slice(1).join('\n\n')}`;
  for (const channel of ['linkedin', 'youtube']) raw[channel].body = opening;
  return raw;
}

for (const stale of [null, 'owner-edit', 'owner-reset']) {
  test(`daily final review revises and validates the new SHA${stale ? `; ${stale} blocks stale approval` : ' after restart'}`, async () => {
    const db = await memDb();
    const [slug] = candidate.rejected;
    const calls = [];
    const ops = editorialServices({ scores: new Map([[slug, lowScores]]), unlisted: new Map([[slug, [uncoveredClient]]]),
      changedScores: [9, 9, 9, 9], revise: (prompt) => { calls.push(prompt); return reviseFromReview(prompt); }, pending: true });
    await vettedFixture(db, candidate.rejected, 1, inventedAttribution);
    const h = harness(db, ops, dec21);
    await h.tick(dec21);
    assert.equal(calls.length, 1, 'real daily gate requests an evidence-bound revision');
    assert.deepEqual(ops.errors, []);
    const [initial, final] = ops.pushes;
    assert.equal(final.approved, true);
    assert.notEqual(initial.sha, final.sha);
    assert.equal(ops.factCalls.length, 2);
    assert.deepEqual(ops.checkRequests, [final.sha]);
    assert.deepEqual(ops.mergeRequests, []);
    const [art] = (await db.query('SELECT branch, files FROM articles WHERE slug = $1', [slug])).rows;
    const rel = `content/articles/${slug}.md`;
    assert.match(parseDoc(art.files[rel]).body, /^Before I widen access/);
    assert.ok(!art.files[rel].includes(inventedAttribution));
    assert.equal(art.files[rel], setDraft(ops.refs.get(art.branch).files[rel]));
    ops.lateChecks.add(final.sha);
    if (stale) ops.refs.get(art.branch).sha = stale === 'owner-reset' ? initial.sha : 'owner-edit';
    await h.tick('2026-12-21T09:30Z', true);
    assert.deepEqual(ops.mergeRequests, stale ? [] : [{ slug, sha: final.sha }]);
    assert.deepEqual(ops.closes, []);
    assert.equal(calls.length, 1);
    assert.equal((await publicationStatus(db, h.clock())).days[0].outcome, stale ? 'held' : 'live');
  });
}

test('Dec 21 #35 replay: 4.8 and uncovered attribution exhaust the persisted budget, then a distinct vetted article goes live', async () => {
  const db = await memDb();
  const [slug] = candidate.rejected;
  let attempts = 0;
  const ops = editorialServices({ scores: new Map([[slug, lowScores]]), unlisted: new Map([[slug, [uncoveredClient]]]), revise: (prompt) => {
    const result = reviseFromReview(prompt);
    if (++attempts === 1) throw Object.assign(new Error('fixture quota deferral'), { defer: true });
    return result;
  } });
  await vettedFixture(db, candidate.rejected, 1, inventedAttribution);
  await vettedFixture(db, candidate.duplicate, 2);
  await vettedFixture(db, candidate.fallback, 3);
  const h = harness(db, ops, dec21, undefined, { GATE_MAX_REVISIONS: '2' });
  await h.tick(dec21);
  assert.equal(attempts, 1);
  assert.deepEqual(ops.closes, []);
  assert.deepEqual(ops.mergeRequests, []);
  assert.equal(ops.pushes.length, 1, '#35 replay uses a new owned PR, never the retired remote PR');
  await h.tick('2026-12-21T09:30Z', true);
  assert.equal(attempts, 2);
  assert.deepEqual(ops.closes, [slug]);
  const fallback = ops.pushes.find((p) => p.slug === candidate.fallback[0] && p.approved);
  assert.ok(fallback, ops.errors.map((e) => e.stack).join('\n'));
  assert.deepEqual(ops.mergeRequests, [{ slug: fallback.slug, sha: fallback.sha }]);
  assert.deepEqual(ops.checkRequests, [fallback.sha]);
  assert.equal((await publicationStatus(db, h.clock())).days[0].slug, fallback.slug);
  await h.tick('2026-12-21T09:45Z', true);
  assert.equal(ops.mergeRequests.length, 1);
  assert.equal(attempts, 2);
});

test('an accepted revision push with a lost response resumes on the journaled SHA', async () => {
  const db = await memDb();
  const [slug] = candidate.rejected;
  let attempts = 0;
  const ops = editorialServices({ scores: new Map([[slug, lowScores]]), unlisted: new Map([[slug, [uncoveredClient]]]),
    changedScores: [9, 9, 9, 9], revise: (prompt) => { attempts++; return reviseFromReview(prompt); },
    afterPush: ({ approved }) => { if (approved) throw new Error('fixture lost push response'); } });
  await vettedFixture(db, candidate.rejected, 1, inventedAttribution);
  const h = harness(db, ops, dec21);
  await h.tick(dec21);
  const rel = `content/articles/${slug}.md`;
  const stored = async () => (await db.query('SELECT files FROM articles WHERE slug = $1', [slug])).rows[0].files[rel];
  assert.ok((await stored()).includes(inventedAttribution), 'do not adopt a head that has not been observed');
  assert.deepEqual(ops.mergeRequests, []);
  assert.deepEqual([...new Set(ops.errors.map((e) => e.message))], ['fixture lost push response']);
  await h.tick('2026-12-21T09:30Z', true);
  const final = ops.pushes.find((p) => p.approved);
  assert.deepEqual(ops.mergeRequests, [{ slug, sha: final.sha }]);
  assert.match(parseDoc(await stored()).body, /^Before I widen access/);
  assert.equal(attempts, 1);
});

test('a duplicate introduced in revision is never pushed or approved', async () => {
  const db = await memDb();
  const [slug] = candidate.rejected;
  const title = 'Let the account owner decide whether to touch this renewal';
  const ops = editorialServices({ scores: new Map([[slug, lowScores]]), unlisted: new Map([[slug, [uncoveredClient]]]),
    covered: [{ title, partner: true }], revise: (prompt) => ({ ...reviseFromReview(prompt), title }) });
  await vettedFixture(db, candidate.rejected, 1, inventedAttribution);
  await vettedFixture(db, candidate.fallback, 2);
  await harness(db, ops, dec21).tick(dec21);
  assert.deepEqual(ops.errors, []);
  assert.deepEqual(ops.closes, [slug]);
  assert.equal(ops.pushes.filter((p) => p.slug === slug).length, 1);
  assert.deepEqual(ops.mergeRequests.map((p) => p.slug), [candidate.fallback[0]]);
});

test('without AUTO_PUBLISH=true nothing publishes until the owner approves that article', async () => {
  const { decideArticle, listArticles, readArticle } = await import('../src/approvals.js');
  for (const value of [undefined, 'false', 'yes']) {
    const db = await memDb(), ops = services();
    const safe = { ...env, AUTO_PUBLISH: value };
    const at = (iso) => JOBS.draft.run({ db, slot: new Date(iso), now: () => new Date(iso), env: safe, log: quiet, deps: ops.deps });
    await inject(db, 'first', 1);
    await inject(db, 'second', 2);
    await at('2026-10-27T08:00Z');
    await at('2026-10-27T09:00Z');
    assert.equal(ops.merges.length, 0);
    assert.equal(ops.pulls.size, 0, 'a draft is not even pushed to the public repo');
    assert.equal(ops.alerts.filter((a) => /waiting for your approval/.test(a.title)).length, 1);
    assert.match((await readArticle(db, 'second')).text, /Original second/);
    assert.equal(await decideArticle(db, 'second', 'approve'), true);
    assert.equal(await decideArticle(db, 'missing', 'approve'), false);
    await at('2026-10-27T10:00Z');
    assert.deepEqual(ops.merges.map((p) => p.title.includes('second')), [true]);
    assert.equal(await decideArticle(db, 'first', 'reject'), true);
    await at('2026-10-28T08:00Z');
    assert.equal(ops.merges.length, 1);
    assert.deepEqual(await listArticles(db), []);
  }
});
