import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as draft from '../src/jobs/daily.js';
import { LOCAL_ROUNDS } from '../src/jobs/draft.js';
import { insertEvidence } from '../src/evidence.js';
import { WRITER_SYSTEM } from '../src/article.js';
import { memDb } from './helpers.js';
import { fixtureRepo, realContentCheck } from './fixture.js';

const quiet = { log() {}, error() {} };
const env = { GITHUB_TOKEN: 't', GITHUB_REPO: 'Gahroot/bookin', AUTO_PUBLISH: 'true', EDITORIAL_PUBLIC_SOURCES: 'cleared', PRESTYJ_EDITORIAL_INVENTORY: 'github' };
const slot = new Date('2026-12-17T09:00:00Z');
const now = () => slot;
const WORDS = ['asset', 'lease', 'debt', 'capital', 'tenant', 'market', 'budget', 'forecast', 'covenant', 'vacancy', 'renewal', 'insurance', 'valuation', 'reserve', 'occupancy', 'investor', 'lender', 'audit', 'zoning', 'closing'];
let k = 0;
const sent = () => { const w = WORDS[k % WORDS.length], v = WORDS[(k * 7 + 3) % WORDS.length], u = WORDS[Math.floor(k / WORDS.length) % WORDS.length]; k++; return `The ${w} team needed ${v} answers about ${u} questions without waiting on a weekly report.`; };
const paraOf = (n) => Array.from({ length: n }, sent).join(' ');
const para = paraOf(1);
const good = {
  title: 'Governed portfolio answers for Triten executives', type: 'case-study',
  description: 'How Triten executives moved from waiting on weekly spreadsheet reports to asking governed portfolio questions directly, with answers traced to source data.',
  audience: 'COOs of real estate funds', primary_keyword: 'governed portfolio data', secondary_keywords: ['AI for real estate funds'],
  answer: 'Triten executives now ask portfolio questions in ChatGPT and get answers drawn from one governed data platform instead of waiting for a weekly spreadsheet report. The change came from connecting the platform to ChatGPT through a controlled interface that only exposes approved, traceable portfolio data to the people allowed to see it.',
  faq: [{ q: 'Does this replace reports?', a: 'It replaces waiting for them.' }], hero_alt: 'Abstract navy glass', cta: 'book',
  claims: [{ text: 'Executives query governed portfolio data from ChatGPT.', kind: 'capability', evidence: ['E1', 'E2'] }],
  body: `## What was the problem?\n\n${paraOf(10)}\n\n## What changed?\n\nExecutives query governed portfolio data from ChatGPT.[^E1][^E2] ${paraOf(10)}\n\n## What does it mean for you?\n\n${paraOf(8)}`,
  linkedin: { hook: 'Weekly reports were the bottleneck.', body: [paraOf(2), paraOf(2), paraOf(2)].join('\n\n') },
  youtube: { hook: 'One question, one governed answer.', body: [paraOf(2), paraOf(2), paraOf(2)].join('\n\n') }
};

async function seed() {
  const db = await memDb();
  await insertEvidence(db, [
    { id: 'wl-2026-10-27-triten-os-1', source_id: 'cleared', public: true, kind: 'github-pr', project: 'triten-os', client: 'Triten', text: 'Executives query governed portfolio data from ChatGPT via MCP.', ref: 'first-party/example#1', url: 'https://github.com/first-party/example/pull/1', date: '2026-10-27' },
    { id: 'gh:Gahroot/triten-os:commit:abc', source_id: 'cleared', public: true, kind: 'github-commit', project: 'triten-os', client: 'Triten', text: 'Add MCP server exposing governed portfolio views', ref: 'first-party/example@abc123def456', url: 'https://github.com/first-party/example/commit/abc123def456', date: '2026-10-26' }
  ]);
  await db.query(`INSERT INTO accomplishments (fingerprint, project, client, title, problem, outcome, evidence_ids, score, exec_score, editorial_intent) VALUES ('fp','triten-os','Triten','Portfolio Q&A','slow reports','ChatGPT answers',$1,90,8,'accomplished-work/portfolios/governed-answers')`,
    [JSON.stringify(['wl-2026-10-27-triten-os-1', 'gh:Gahroot/triten-os:commit:abc'])]);
  return db;
}
const catalog = { articles: [], projects: [{ slug: 'triten-os' }] };
function deps(fx, raws, calls, { failFact = false, inventory = catalog } = {}) {
  let checked = 0;
  return {
    completeJson: async () => { calls.push('writer'); return raws.shift() || good; },
    complete: async (system, prompt) => {
      if (/EDITOR/.test(system)) return JSON.stringify(Object.fromEntries(['executive_relevance', 'distinctiveness', 'clarity', 'repetition'].map((d) => [d, { score: 9, reason: 'pass' }])));
      calls.push('fact');
      const claims = JSON.parse(prompt.split('Claims with their evidence:\n')[1].split('\n\nAll listed')[0]);
      checked++;
      return JSON.stringify({ verdicts: claims.map((c) => ({ index: c.index, verdict: failFact && checked === 1 ? 'unsupported' : 'supported', reason: 'fixture' })), unlisted: [], confidential: [] });
    },
    editorialInventory: async () => inventory,
    withCheckout: async (fn) => fn(fx.dir),
    contentCheck: async (dir) => { const r = await realContentCheck(dir); assert.ok(r.ok, r.detail); return r; },
    gh: async (method, route) => {
      calls.push(`${method} ${route}`);
      if (route.includes('state=all&')) return [];
      if (route.includes('/git/ref/')) throw Object.assign(new Error('not found'), { status: 404 });
      if (route.endsWith('/pulls')) return { number: 12, state: 'open', labels: [], draft: false, base: { ref: 'master' }, head: { ref: 'engine/daily-2026-12-17-governed-portfolio-answers-for-triten-executives', repo: { full_name: 'Gahroot/bookin' }, sha: 'initial-sha' } };
      if (route.includes('/reviews?')) return [];
      assert.fail(`${method} ${route}`);
    },
    commitAndPush: async (_dir, branch, _title, beforePush) => { calls.push(`push ${branch}`); await beforePush('initial-sha'); return true; },
    gate: async () => ({ outcome: 'merged', sha: 'squash-sha' }),
    observeLive: async () => true,
  };
}

test('writer prompt forbids presenting worklog minutes as hours worked', () => assert.match(WRITER_SYSTEM, /unattended/));

test('daily draft: confidential leakage is rejected privately after bounded revisions', async () => {
  const db = await seed(), fx = await fixtureRepo();
  try {
    const calls = [];
    const leaky = { ...good, body: `${good.body}\n\nWe touched apps/api/src/portfolio.ts and token ghp_${'a'.repeat(30)}.` };
    const r = await draft.run({ db, slot, now, env, log: quiet, deps: deps(fx, Array(4).fill(leaky), calls) });
    assert.equal(r.outcome, 'no vetted article');
    assert.deepEqual(calls, Array(LOCAL_ROUNDS + 1).fill('writer'));
    assert.equal((await db.query('SELECT status FROM accomplishments')).rows[0].status, 'rejected_quality');
  } finally { await fx.cleanup(); }
});

test('daily draft: unsupported claim is revised and independently checked before any push', async () => {
  const db = await seed(), fx = await fixtureRepo();
  try {
    const calls = [];
    const text = 'Executives query governed portfolio data from ChatGPT.';
    const first = { ...good, claims: [{ ...good.claims[0], text: 'Executives always receive guaranteed real-time answers.' }], body: good.body.replace(text, 'Executives always receive guaranteed real-time answers.') };
    const r = await draft.run({ db, slot, now, env, log: quiet, deps: deps(fx, [first, good], calls, { failFact: true }) });
    assert.equal(r.outcome, 'live');
    assert.deepEqual(calls.slice(0, 4), ['writer', 'fact', 'writer', 'fact']);
    assert.ok(calls.some((c) => c.startsWith('push engine/daily-')));
    assert.doesNotMatch(readFileSync(path.join(fx.dir, 'content/articles/governed-portfolio-answers-for-triten-executives.md'), 'utf8'), /guaranteed real-time/);
    assert.equal((await db.query('SELECT status FROM articles')).rows[0].status, 'published');
  } finally { await fx.cleanup(); }
});

test('daily draft: Prestyj pending or published duplicates spend no writer calls', async () => {
  const db = await seed(), fx = await fixtureRepo();
  try {
    const calls = [];
    const r = await draft.run({ db, slot, now, env, log: quiet, deps: deps(fx, [], calls, { inventory: { ...catalog, articles: [{ slug: 'partner-article', editorial_intent: 'accomplished-work/portfolios/governed-answers' }] } }) });
    assert.equal(r.outcome, 'no vetted article');
    assert.deepEqual(calls, []);
  } finally { await fx.cleanup(); }
});
