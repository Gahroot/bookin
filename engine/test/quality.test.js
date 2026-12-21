import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as discover from '../src/jobs/discover.js';
import * as draft from '../src/jobs/daily.js';
import { styleIssues, stripFootnoteDefs, WRITER_SYSTEM, exemplarBlock } from '../src/article.js';
import { parseDoc } from '../src/content.js';
import { insertEvidence } from '../src/evidence.js';
import { memDb } from './helpers.js';
import { fixtureRepo, realContentCheck } from './fixture.js';
import { EDITOR_DIMS, EDITOR_SYSTEM, FACT_SYSTEM } from '../src/jobs/gate.js';

const quiet = { log() {}, error() {} };
const ev = (id, date, kind = 'github-commit', ref = id) => ({ id, source_id: 's', kind, project: 'ez-coder', client: 'EZ Coder', text: `text ${id}`, ref, date, public: true, url: 'https://github.com/x' });

test('adjustScore: 1-10 clamp, single item capped at 6, single day loses 1, multi-day clusters keep score', () => {
  assert.equal(discover.adjustScore(9, [ev('a', '2026-10-01')]).score, 6);
  assert.equal(discover.adjustScore(9, [ev('a', '2026-10-01'), ev('b', '2026-10-01')]).score, 8);
  assert.equal(discover.adjustScore(9, [ev('a', '2026-10-01'), ev('b', '2026-10-01', 'worklog')]).score, 9);
  assert.equal(discover.adjustScore(9, [ev('a', '2026-10-01'), ev('b', '2026-10-05')]).score, 9);
  assert.equal(discover.adjustScore(80, [ev('a', '2026-10-01'), ev('b', '2026-10-05')]).score, 8, 'a 0-100 reply is rescaled');
  assert.equal(discover.adjustScore('x', []).score, 1);
});

test('discover: stores 1-10 score + rationale, skips anything an existing (draft) article already covers', async () => {
  const db = await memDb();
  await insertEvidence(db, [ev('e1', '2026-10-01', 'github-commit', 'Gahroot/ezcoder@aaa'), ev('e2', '2026-10-03', 'github-commit', 'Gahroot/ezcoder@bbb'), ev('e3', '2026-10-04'), ev('e4', '2026-10-09'), ev('e5', '2026-10-09')]);
  let prompt = '';
  const out = await discover.run({ db, env: {}, log: quiet, deps: {
    existingContent: async () => ({ articles: [{ slug: 'a-paid-ai-tier', title: 'A paid AI tier should never become an automatic fallback', status: 'draft', refs: ['Gahroot/ezcoder@aaa', 'Gahroot/ezcoder@bbb'] }], projects: [] }),
    completeJson: async (sys, p) => { prompt = sys; return { accomplishments: [
      { project: 'ez-coder', title: 'Paid model confirmation', evidence: ['e1', 'e2'], score: 9, rationale: 'x' },
      { project: 'ez-coder', title: 'Unattended agents ship client work overnight with review', problem: 'p', outcome: 'o', evidence: ['e3', 'e4'], score: 8, rationale: 'Operators care about throughput.' },
      { project: 'ez-coder', title: 'Settings toggle', evidence: ['e5'], score: 9, rationale: 'y' }] }; }
  } });
  assert.match(prompt, /1-3: tool-internal configuration/);
  assert.equal(out.duplicates[0].title, 'Paid model confirmation');
  assert.match(out.duplicates[0].duplicateOf, /a-paid-ai-tier/);
  const rows = (await db.query('SELECT title, exec_score, score_rationale FROM accomplishments ORDER BY id')).rows;
  assert.deepEqual(rows.map((r) => [r.title, r.exec_score]), [['Unattended agents ship client work overnight with review', 8], ['Settings toggle', 6]]);
  assert.match(rows[1].score_rationale, /capped at 6/);
  assert.equal(out.draftable, 1);
});

test('daily discovery accepts only stable, recognized owner decision identities', () => {
  assert.equal(discover.editorialIntent({ topic: 'renewals', subtopic: 'equipment-leases', decision: 'who-intervenes' }), 'renewals/equipment-leases/who-intervenes');
  assert.equal(discover.editorialIntent({ topic: 'renewals', subtopic: 'equipment-leases', decision: 'deploy a bot' }), null);
  assert.equal(discover.editorialIntent({ topic: 'unknown', subtopic: 'equipment-leases', decision: 'who-intervenes' }), null);
  assert.match(exemplarBlock('SEED'), /STYLE EXEMPLAR[\s\S]*SEED/);
});

test('writer prompt sets the bar: arc, state once, no hedging, no footnote definitions', () => {
  for (const re of [/What it means for you/, /state each claim ONCE/, /No hedging chains/, /Do NOT write footnote definitions/, /unattended/]) assert.match(WRITER_SYSTEM, re);
});

test('style checks catch the unpublished field note and pass the seed articles', () => {
  const bad = parseDoc(readFileSync(new URL('../../content/articles/a-paid-ai-tier-should-never-become-an-automatic-fallback.md', import.meta.url), 'utf8'));
  const issues = styleIssues(bad.data, bad.body);
  assert.ok(issues.some((i) => /answer\/FAQ copies body/.test(i)), issues.join('\n'));
  assert.ok(issues.some((i) => /hedging/.test(i)));
  assert.ok(issues.some((i) => /footnote definitions/.test(i)));
  for (const f of ['portfolio-risk-review-in-minutes-with-chatgpt', 'shipping-business-software-with-ai-agents', 'autonomous-content-engine-fact-check-gate']) {
    const d = parseDoc(readFileSync(new URL(`../../content/articles/${f}.md`, import.meta.url), 'utf8'));
    assert.deepEqual(styleIssues(d.data, d.body), [], f);
  }
  assert.equal(stripFootnoteDefs('Text.[^E1]\n\n[^E1]: Supplied public commit evidence.\n[^E2]: x'), 'Text.[^E1]');
});

test('cleared owner-decision evidence flows through discovery, the assigned brief, and private vetting into the reserve', async () => {
  const db = await memDb(), fx = await fixtureRepo();
  try {
    const slot = new Date('2026-12-17T09:00Z'), now = () => slot;
    const env = { GITHUB_TOKEN: 'fixture', GITHUB_REPO: 'Gahroot/bookin', AUTO_PUBLISH: 'true', EDITORIAL_PUBLIC_SOURCES: 's', PRESTYJ_EDITORIAL_INVENTORY: 'github' };
    const slug = 'fixture-discount-floor';
    const intent = { topic: 'pricing-authority', subtopic: 'discounts', decision: 'who-sets-the-floor' };
    const id = Object.values(intent).join('/');
    const sample = parseDoc(readFileSync(new URL('../../content/articles/first-chatgpt-workflow-for-a-small-business.md', import.meta.url), 'utf8'));
    const claim = 'The sample quote policy names the margin owner as the discount approver.';
    await insertEvidence(db, [
      { ...ev('policy', '2026-10-01', 'github-commit', 'fixture/policies@abc123def456'), text: claim },
      { ...ev('template', '2026-10-02', 'github-commit', 'fixture/policies@def456abc123'), text: 'The sample intake template flags requests outside standard terms.' },
      { ...ev('private', '2026-10-03'), public: false, text: 'Private fixture must not appear in discovery.' },
    ]);
    const editorialInventory = async () => ({ articles: [], projects: [{ slug: 'ez-coder' }] });
    const found = await discover.run({ db, env, log: quiet, deps: { editorialInventory, completeJson: async (system, prompt) => {
      assert.ok(system.includes(id));
      assert.doesNotMatch(prompt, /Private fixture/);
      return { accomplishments: [{ ...intent, title: 'Who owns the discount floor?', project: 'ez-coder', score: 9, evidence: ['policy', 'template'] }] };
    } } });
    assert.equal(found.draftable, 1);
    const social = { hook: 'Keep discount exceptions with the owner.', body: 'An assistant can route a discount request without granting an exception. Use the written terms to flag requests for review, then keep the binding decision with the person who owns margin.' };
    const raw = { ...sample.data, slug, title: 'Keep discount exceptions with the margin owner', type: 'case-study',
      claims: [{ text: claim, kind: 'capability', evidence: ['E1'] }],
      body: `I would let AI flag a discount request. I would not let it set the floor. ${claim}[^E1]\n\n${sample.body.replace(/I used the same separation[^\n]*?\[\^E1\] /, '')}`,
      linkedin: social, youtube: social };
    const calls = [];
    await assert.rejects(draft.run({ db, slot, now, env, log: quiet, deps: {
      editorialInventory, withCheckout: async (fn) => fn(fx.dir), contentCheck: async (dir) => {
        const result = await realContentCheck(dir); assert.ok(result.ok, result.detail); return result;
      },
      completeJson: async (_system, prompt) => {
        calls.push('writer');
        for (const text of ['owner-decision essay', 'Who sets the floor', 'Delegate to AI:', 'Keep human:', 'Tradeoff:', 'When to leave it alone:']) assert.ok(prompt.includes(text), text);
        return raw;
      },
      complete: async (system, prompt) => {
        if (system === FACT_SYSTEM) {
          calls.push('fact');
          assert.ok(prompt.includes(claim));
          return JSON.stringify({ verdicts: [{ index: 0, verdict: 'supported', reason: 'Fixture policy' }], unlisted: [], confidential: [] });
        }
        calls.push('editor');
        assert.ok(system.startsWith(EDITOR_SYSTEM));
        assert.match(prompt, /Assigned owner-decision brief:[\s\S]*Who sets the floor/);
        return JSON.stringify({ ...Object.fromEntries(EDITOR_DIMS.map((dim) => [dim, { score: 9, reason: 'Fixture' }])), brief_fit: { ok: true, reason: 'Fixture' } });
      },
      gh: async (method, route) => {
        assert.equal(method, 'GET');
        assert.match(route, /pulls\?state=all/);
        throw new Error('Fixture GitHub unavailable after private vetting');
      },
    } }), /^Error: Fixture GitHub unavailable after private vetting$/);
    assert.deepEqual(calls, ['writer', 'fact', 'editor']);
    const [art] = (await db.query('SELECT slug, status, files FROM articles')).rows;
    assert.equal(art.slug, slug);
    assert.equal(art.status, 'vetted');
    const { data, body } = parseDoc(art.files[`content/articles/${slug}.md`]);
    assert.equal(data.editorial_intent, id);
    assert.equal(data.type, 'article');
    assert.equal(data.project, undefined);
    assert.equal(data.status, 'draft');
    assert.deepEqual(data.faq, []);
    assert.match(body, /discount approver\.\[\^E1\]/);
    assert.equal(data.evidence[0].ref, 'fixture/policies@abc123def456');
  } finally { await fx.cleanup(); }
});
