import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { processPr, waitForChecks } from '../src/jobs/gate.js';
import { insertEvidence } from '../src/evidence.js';
import { parseDoc } from '../src/content.js';
import { memDb } from './helpers.js';
import { fixtureRepo, realContentCheck } from './fixture.js';

const quiet = { log() {}, error() {} };
const SLUG = 'shipping-business-software-with-ai-agents';
const REL = `content/articles/${SLUG}.md`;
const env = { GITHUB_TOKEN: 't', GITHUB_REPO: 'Gahroot/bookin', AUTO_PUBLISH: 'true', GATE_CI_POLL_MS: '1', GATE_MAX_REVISIONS: '0' };
const repo = 'Gahroot/bookin';
const social = ['linkedin', 'youtube'].map((name) => `content/social/${SLUG}/${name}.md`);
const pr = { number: 9, state: 'open', merged: false, draft: false, labels: [], title: 'Article', html_url: 'u', base: { ref: 'master' }, head: { ref: `engine/daily-${SLUG}`, repo: { full_name: repo }, sha: 'sha1' } };
const opts = { env, log: quiet, dailySlug: SLUG, initialSha: 'sha1', mayMerge: async () => true };

async function setup(fx) {
  const db = await memDb();
  await mkdir(path.join(fx.dir, path.dirname(social[0])), { recursive: true });
  for (const rel of social) await writeFile(path.join(fx.dir, rel), `---
source_article: ${SLUG}
status: draft
hook: A practical owner decision
---

Decide what the business can verify before it rolls out an automated workflow to the whole team. Keep the decision tied to the original operating problem and the way the team works today.
`);
  const { data } = parseDoc(await readFile(path.join(fx.dir, REL), 'utf8'));
  await insertEvidence(db, data.evidence.map((e) => ({ id: e.ref, source_id: 's', kind: e.kind, text: `${e.title}. Evidence for the claims.`, ref: e.ref, public: e.public, url: e.url })));
  return { db, claims: data.claims };
}
const scores = (n) => JSON.stringify(Object.fromEntries(['executive_relevance', 'distinctiveness', 'clarity', 'repetition'].map((d) => [d, { score: n, reason: `r${n}` }])));
function deps(fx, { verdict = 'supported', editor = 9, calls }) {
  let head = pr.head.sha;
  return {
    withCheckout: (fn) => fn(fx.dir),
    contentCheck: realContentCheck,
    commitAndPush: async (dir, branch, msg, beforePush) => { await beforePush('sha2'); calls.push(['push', msg]); head = 'sha2'; return true; },
    headSha: async () => head,
    upsertIssue: async (i) => { calls.push(['issue', i.label]); },
    sleep: async () => {}, now: () => 0,
    complete: async (s, p) => /EDITOR/.test(s) ? (calls.push('editor'), scores(editor)) : JSON.stringify({ verdicts: JSON.parse(p.split('Claims with their evidence:\n')[1].split('\n\nAll listed')[0]).map((it) => ({ index: it.index, verdict, reason: 'r' })), unlisted: [], confidential: [] }),
    gh: async (method, route, body) => {
      calls.push([method, route.replace('/repos/Gahroot/bookin', '')]);
      if (route.endsWith('/files?per_page=100')) return [REL, ...social].map((filename) => ({ filename, status: 'added' }));
      if (route.includes('/check-runs')) return { check_runs: [{ name: 'check', head_sha: 'sha2', app: { slug: 'github-actions' }, status: 'completed', conclusion: 'success' }] };
      if (route.endsWith('/merge')) { assert.equal(body.sha, 'sha2'); return { merged: true, sha: 'squash-sha' }; }
      if (route.includes('/reviews?')) return [];
      if (method === 'PATCH' && route.endsWith('/pulls/9')) return { ...pr, state: 'closed', head: { ...pr.head, sha: head } };
      if (method === 'GET' && route.endsWith('/pulls/9')) return { ...pr, head: { ...pr.head, sha: head } };
      if (route.includes('/issues?')) return [];
      return {};
    }
  };
}

test('gate: all claims supported + real content-check + CI green -> approved and squash-merged', async () => {
  const fx = await fixtureRepo();
  try {
    const { db } = await setup(fx);
    const calls = [];
    const r = await processPr(db, pr, { ...opts, deps: deps(fx, { calls }), log: quiet });
    assert.equal(r.outcome, 'merged', r.why);
    assert.ok(calls.some((c) => c[0] === 'PUT' && c[1] === '/pulls/9/merge'));
    assert.ok(calls.some((c) => c[0] === 'push' && /Auto-approve/.test(c[1])));
    const out = parseDoc(await readFile(path.join(fx.dir, REL), 'utf8')).data;
    assert.equal(out.approved_by, 'auto-review (nolangrout engine)');
    const g = (await db.query('SELECT outcome FROM gate_results ORDER BY id')).rows.map((x) => x.outcome);
    assert.deepEqual(g, ['approved']);
    assert.equal(r.sha, 'squash-sha');
  } finally { await fx.cleanup(); }
});

test('gate: an unsupported claim -> reject, no merge', async () => {
  const fx = await fixtureRepo();
  try {
    const { db } = await setup(fx);
    const calls = [];
    const r = await processPr(db, pr, { ...opts, deps: deps(fx, { verdict: 'unsupported', calls }), log: quiet });
    assert.equal(r.outcome, 'rejected');
    assert.ok(!calls.some((c) => c[0] === 'PUT'));
    assert.ok(!calls.some((c) => c[0] === 'push'));
    const [record] = (await db.query('SELECT checks FROM gate_results')).rows;
    assert.deepEqual(record.checks.filter((c) => !c.ok).map((c) => c.name), [`fact-check (${SLUG})`]);
    assert.ok(calls.some((c) => c[0] === 'PATCH' && c[1] === '/pulls/9'));
    assert.equal(await processPr(db, pr, { ...opts, deps: deps(fx, { calls: [] }), log: quiet }), null, 'not re-gated without a new commit');
  } finally { await fx.cleanup(); }
});

test('gate: content-check script missing -> fails closed (retry without merge)', async () => {
  const fx = await fixtureRepo({ script: false });
  try {
    const { db } = await setup(fx);
    const calls = [];
    const r = await processPr(db, pr, { ...opts, env: { ...env, GATE_MAX_REVISIONS: '3' }, deps: deps(fx, { calls }), log: quiet });
    assert.equal(r.outcome, 'blocked');
    assert.ok(!calls.some((c) => c[0] === 'PUT' || c[0] === 'push'));
  } finally { await fx.cleanup(); }
});

test('gate: low editor score closes the PR and records the verdict for the reservation owner', async () => {
  const fx = await fixtureRepo();
  try {
    const { db } = await setup(fx);
    await db.query(`INSERT INTO accomplishments (fingerprint, title, evidence_ids, status, article_slug, exec_score) VALUES ('f','t','[]','drafted',$1,8)`, [SLUG]);
    await db.query(`INSERT INTO articles (slug, status) VALUES ($1, 'draft')`, [SLUG]);
    const calls = [];
    const r = await processPr(db, pr, { ...opts, deps: deps(fx, { editor: 6, calls }), log: quiet });
    assert.equal(r.outcome, 'rejected');
    assert.ok(calls.some((c) => c[0] === 'PATCH' && c[1] === '/pulls/9'), 'PR closed');
    assert.ok(!calls.some((c) => c[0] === 'PUT' || c[0] === 'push'));
    assert.ok(!calls.some((c) => c[0] === 'POST'), 'editorial feedback stays private');
    assert.equal((await db.query('SELECT status FROM accomplishments')).rows[0].status, 'drafted');
    assert.equal((await db.query('SELECT status FROM articles')).rows[0].status, 'draft');
    const g = (await db.query("SELECT outcome, editor FROM gate_results")).rows[0];
    assert.equal(g.outcome, 'rejected');
    assert.equal(g.editor[SLUG].average, 6);
    assert.equal(await processPr(db, pr, { ...opts, deps: deps(fx, { calls: [] }), log: quiet }), null);
  } finally { await fx.cleanup(); }
});

test('gate: editor average must reach 8 even when every score is 7', async () => {
  const fx = await fixtureRepo();
  try {
    const { db } = await setup(fx);
    const r = await processPr(db, pr, { ...opts, deps: deps(fx, { editor: 7, calls: [] }), log: quiet });
    assert.equal(r.outcome, 'rejected');
  } finally { await fx.cleanup(); }
});


test('CI requires the expected successful GitHub Actions job at the exact head SHA', async () => {
  const good = { name: 'check', head_sha: 'expected', app: { slug: 'github-actions' }, status: 'completed', conclusion: 'success' };
  async function result(check_runs) {
    return (await waitForChecks('expected', { env: { ...env, GATE_CI_TIMEOUT_MS: '0' }, deps: { now: () => 0, gh: async (_method, route) => {
      assert.match(route, /commits\/expected\/check-runs/); return { check_runs };
    } } })).state;
  }
  assert.equal(await result([{ ...good, head_sha: 'old' }]), 'timeout');
  assert.equal(await result([{ ...good, name: 'Vercel' }]), 'timeout');
  assert.equal(await result([{ ...good, app: { slug: 'unrelated' } }]), 'timeout');
  assert.equal(await result([{ ...good, conclusion: 'skipped' }]), 'timeout');
  assert.equal(await result([{ ...good, conclusion: 'failure' }]), 'failure');
  assert.equal(await result([good]), 'success');
});

test('manual holds and previously rejected PR numbers are never re-gated', async () => {
  for (const held of [{ ...pr, labels: [{ name: 'do-not-merge' }] }, { ...pr, draft: true }, { ...pr, number: 31 }, { ...pr, number: 33 }, { ...pr, number: 35 }]) {
    assert.equal(await processPr(null, held, { ...opts, deps: { gh: () => assert.fail('held PR was touched') } }), null);
  }
});

test('CI success cannot merge after the PR head changes or a manual hold arrives', async () => {
  for (const changed of [
    { ...pr, head: { ...pr.head, sha: 'human-edit' } },
    { ...pr, labels: [{ name: 'manual-hold' }] },
  ]) {
    const db = await memDb();
    await db.query("INSERT INTO gate_results (pr_number, head_sha, slugs, outcome) VALUES (9,'sha1',$1,'approved')", [SLUG]);
    const result = await processPr(db, pr, { ...opts, deps: { gh: async (method, route) => {
      assert.equal(method, 'GET');
      if (route.includes('/files?')) return [REL, ...social].map((filename) => ({ filename, status: 'added' }));
      if (route.includes('/check-runs?')) return { check_runs: [{ name: 'check', head_sha: 'sha1', app: { slug: 'github-actions' }, status: 'completed', conclusion: 'success' }] };
      return changed;
    } } });
    assert.equal(result.outcome, 'blocked');
  }
});
