// Article/social file building, local pre-push checks and the Codex writer/reviser prompts.
import { completeJson, BRAND } from './llm.js';
import { serializeDoc, parseDoc, slugify, markerIds } from './content.js';
import { confidentialityLint, uncoveredNumbers } from './lint.js';
import { dateStr } from './evidence.js';
import { briefText, isEditorialIntent, resolveBrief } from './editorial.js';

export const MAX_EVIDENCE = 12;
const KINDS = new Set(['outcome', 'metric', 'capability', 'time-saved']);
const TYPES = new Set(['case-study', 'article', 'field-note']);

/** DB evidence rows -> article evidence entries (E1..En). Private entries get a generic title and never a URL. */
export function evidenceEntries(rows) {
  return rows.slice(0, MAX_EVIDENCE).map((r, i) => ({
    eid: `E${i + 1}`,
    row: r,
    entry: {
      id: `E${i + 1}`, kind: r.kind,
      title: r.public ? String(r.title || r.ref).slice(0, 160) : `${r.client || 'Client'} private build record (${String(r.kind).replace('github-', '')})`,
      date: dateStr(r.date) || dateStr(r.fetched_at) || dateStr(new Date()),
      public: Boolean(r.public), ref: r.ref, ...(r.public && r.url ? { url: r.url } : {})
    }
  }));
}

export const WRITER_SYSTEM = `${BRAND}
You write one distinctive piece for nolangrout.com in the assigned lane. All factual assertions must be backed only by the numbered evidence provided (E1, E2...). Each evidence item shows whether it is public; private details stay private (describe the business capability, not internals).
Readers are COOs, fund executives and operators. Write about the business problem, not the tool. If a detail only matters to engineers or to users of one product (settings, model names, billing modes, toggles), leave it out or translate it into what it means for a business.
Accomplished-work story arc, with H2/H3 headings phrased as the questions an executive would ask:
1. The problem: what was costly, slow, risky or broken, and for whom.
2. What changed: the decision and the system, in plain words.
3. The outcome: what is different now, with evidence markers.
4. What it means for you: what the reader should ask of their own organisation or vendors.
Owner-decision arc instead: open with the specific decision and Nolan's answer. Contrast what AI should handle with who makes the binding decision, why, and when to leave the workflow alone. Ground the essay in a narrow sourced factual anchor with a listed claim and inline evidence markers. Explicitly separate observed facts from judgment; a public record illustrates only what it says, not what Nolan or a client did. Any example must be clearly hypothetical, with no projected lift or invented data.
Neither lane is a Prestyj implementation playbook. Do not copy or use Acquisition.com. Never turn a recommendation into an invented client experience or result.
Voice: concrete, plain and confident. Use first-person judgment in an essay, not "I built", "I saw" or "we now" as substitutes for evidence. State things directly. No hedging chains ("I would", "I prefer", "my position is", "it does not establish"); at most one "I would" in the whole piece. No tutorials, no code, no generic AI commentary, no buzzwords.
Repetition: state each claim ONCE in the body. The required answer must stand alone in fresh words, never copy a body sentence or claim verbatim. Use faq: [] if there is no genuinely new question. Do not restate the same fact in another body section.
Body: Markdown, 800-1200 words, no H1 (the title is the H1). Cite evidence inline with [^E1] markers right after the sentence they support. Do NOT write footnote definitions ("[^E1]: ...") — the site renders each footnote from the evidence title.
Every factual assertion, including identity, role, attribution, operating practice, capability or result, must be covered by a listed claim with its supporting evidence IDs, wherever it appears (including title, description, answer, FAQ and social hooks). Do not list recommendations as factual claims. Any number in the body must appear verbatim in a claim text. Never invent numbers.
Also write a LinkedIn post (hook + 120-220 words, line breaks, ends with an invitation to book a call at nolangrout.com/book) and a YouTube short script (hook + 3-5 beats + CTA). Both may only restate the article's claims.
Return JSON: {"title","type":"case-study|article|field-note","description":"150-160 characters","audience","primary_keyword","secondary_keywords":[...],"answer":"40-60 word direct answer","faq":[{"q","a"}],"hero_alt","cta":"book","claims":[{"text","kind":"outcome|metric|capability|time-saved","evidence":["E1"]}],"body","linkedin":{"hook","body"},"youtube":{"hook","body"}}`;

/** Few-shot: one published seed article as the style and quality bar (not a topic to copy). */
export const exemplarBlock = (exemplar) => exemplar ? `\n\nSTYLE EXEMPLAR (the quality bar: match its executive framing, structure, voice and economy; do NOT reuse its topic, facts or sentences):\n"""\n${String(exemplar).slice(0, 14000)}\n"""` : '';

export function evidencePrompt(entries) {
  return entries.map(({ eid, row }) => `${eid} [${row.public ? 'public' : 'PRIVATE'}; ${row.kind}; ${dateStr(row.date) || ''}; project ${row.project || '-'}]: ${String(row.text).slice(0, 1200)}`).join('\n');
}

export async function writeArticle({ acc, entries, db, env, log, exemplar = null, completeImpl = completeJson }) {
  const brief = resolveBrief(acc.editorial_intent);
  const framing = brief ? `Lane: owner-decision essay (type: article)\n${briefText(brief)}` : `Lane: accomplished work. Discovery notes are leads, not evidence.\nAccomplishment to write about (project ${acc.project}, client ${acc.client || 'n/a'}):\nTitle idea: ${acc.title}\nProblem: ${acc.problem}\nOutcome: ${acc.outcome}\nWhy it matters: ${acc.score_rationale || ''}`;
  const prompt = `${framing}\n\nEvidence:\n${evidencePrompt(entries)}${exemplarBlock(exemplar)}`;
  return completeImpl(WRITER_SYSTEM, prompt, { db, env, job: 'draft', log });
}

export async function reviseArticle({ raw, entries, feedback, editorialIntent = raw.editorial_intent, db, env, log, job = 'draft', completeImpl = completeJson }) {
  const brief = resolveBrief(editorialIntent);
  const lane = brief ? `Lane: owner-decision essay (type: article)\n${briefText(brief)}` : 'Lane: accomplished work.';
  const prompt = `${lane}\n\nYour previous draft failed automated checks. Fix every problem below and return the COMPLETE JSON again in the same shape. Remove or soften any statement the evidence does not directly support; never add new facts. Editor feedback about relevance, distinctiveness, clarity or repetition means rewriting the framing and structure, not just swapping words.\n\nProblems:\n${feedback.map((f) => `- ${f}`).join('\n')}\n\nEvidence:\n${evidencePrompt(entries)}\n\nPrevious draft JSON:\n${JSON.stringify(raw)}`;
  return completeImpl(WRITER_SYSTEM, prompt, { db, env, job, log });
}

/** The site renders footnotes from evidence titles; drop any "[^E1]: ..." definitions the writer added. */
export const stripFootnoteDefs = (body) => String(body || '').replace(/^\[\^[^\]]+\]:.*(\n(?: {2,}|\t).*)*\n?/gm, '').replace(/\n{3,}/g, '\n\n').trim();

const sentences = (t) => String(t || '').replace(/\[\^[^\]]+\]/g, '').split(/(?<=[.!?])\s+|\n+/).map((x) => x.replace(/^[#>*\-\s]+/, '').trim().toLowerCase()).filter((x) => x.split(/\s+/).length >= 6);

/** Repetition + hedging checks (the gate's editor judges the rest). */
export function styleIssues(data, body) {
  const issues = [];
  const b = String(body).replace(/\[\^[^\]]+\]/g, '').toLowerCase();
  for (const c of data.claims || []) {
    const t = String(c.text || '').trim().toLowerCase().replace(/[.!?]$/, '');
    if (t.length < 25) continue;
    const n = b.split(t).length - 1;
    if (n > 1) issues.push(`claim stated ${n} times in the body (state it once): "${c.text.slice(0, 80)}"`);
  }
  const bodySet = new Set(sentences(body));
  const copied = [...sentences(data.answer), ...(data.faq || []).flatMap((f) => sentences(f.a))].filter((x) => bodySet.has(x));
  if (copied.length) issues.push(`answer/FAQ copies body sentences verbatim (summarise in fresh words): "${copied[0].slice(0, 80)}"`);
  const seen = new Set();
  for (const x of sentences(body)) { if (seen.has(x)) { issues.push(`body repeats a sentence: "${x.slice(0, 80)}"`); break; } seen.add(x); }
  const hedges = (String(body).match(/\b(I would|I'd|I prefer|my position is|my preference is|does not establish)\b/gi) || []).length;
  if (hedges > 2) issues.push(`hedging: ${hedges} "I would / I prefer / my position" phrases (write directly; at most one)`);
  if (/^\[\^[^\]]+\]:/m.test(body)) issues.push('footnote definitions in body (the site renders them from evidence titles)');
  return issues;
}

/** Writer JSON -> repo files. Returns { slug, files, data }. */
export function buildFiles(raw, { slug: fixedSlug, entries, project, today, heroImage, editorialIntent }) {
  const slug = fixedSlug || slugify(raw.slug || raw.title);
  if (!slug) throw new Error('article has no title');
  const brief = resolveBrief(editorialIntent);
  const data = {
    title: String(raw.title || '').trim(), slug, type: brief ? 'article' : TYPES.has(raw.type) ? raw.type : 'case-study',
    description: String(raw.description || '').replace(/\s+/g, ' ').trim(), date: today, updated: today, status: 'draft',
    ...(!brief && project ? { project } : {}), ...(editorialIntent ? { editorial_intent: editorialIntent } : {}), audience: String(raw.audience || 'Executives and operators').trim(),
    primary_keyword: String(raw.primary_keyword || '').trim(), secondary_keywords: (raw.secondary_keywords || []).map(String).slice(0, 8),
    answer: String(raw.answer || '').replace(/\s+/g, ' ').trim(),
    ...(heroImage ? { hero_image: heroImage, hero_alt: String(raw.hero_alt || 'Abstract navy and blue glass illustration').trim() } : {}),
    faq: (raw.faq || []).filter((f) => f && f.q && f.a).map((f) => ({ q: String(f.q).trim(), a: String(f.a).trim() })).slice(0, 6),
    cta: raw.cta === 'prestyj' ? 'prestyj' : 'book',
    claims: (raw.claims || []).filter((c) => c && c.text).map((c) => ({ text: String(c.text).trim(), kind: KINDS.has(c.kind) ? c.kind : 'outcome', evidence: (c.evidence || []).map(String) })),
    evidence: entries.map((e) => e.entry)
  };
  const social = (k, s) => serializeDoc({ source_article: slug, status: 'draft', hook: String((s && s.hook) || '').trim() }, (s && s.body) || '');
  const files = {
    [`content/articles/${slug}.md`]: serializeDoc(data, stripFootnoteDefs(raw.body)),
    [`content/social/${slug}/linkedin.md`]: social('linkedin', raw.linkedin),
    [`content/social/${slug}/youtube.md`]: social('youtube', raw.youtube)
  };
  return { slug, files, data };
}

const words = (s) => String(s || '').split(/\s+/).filter(Boolean).length;

/** Everything checked locally before any push. Returns issues (empty = clean). */
export function editorialIssues(data, body, rows) {
  const id = data.editorial_intent;
  if (id !== undefined && !isEditorialIntent(id)) return ['unrecognized editorial intent'];
  if (!resolveBrief(id)) return [];
  const issues = [];
  if (data.type !== 'article' || data.project !== undefined) issues.push('owner decisions must be essays without a client project attribution');
  const refs = new Set(rows.filter((r) => r.public).map((r) => r.ref));
  const markers = new Set(markerIds(body));
  const anchorIds = new Set((Array.isArray(data.evidence) ? data.evidence : [])
    .filter((e) => e?.public === true && refs.has(e.ref) && markers.has(e.id)).map((e) => e.id));
  if (!(Array.isArray(data.claims) && data.claims.some((c) => c?.text && Array.isArray(c.evidence) && c.evidence.some((eid) => anchorIds.has(eid))))) {
    issues.push('owner decision needs a listed factual anchor citing public evidence inline');
  }
  return issues;
}

export function localCheck(files, evidenceRows, { allow = [] } = {}) {
  const issues = confidentialityLint(files, { evidence: evidenceRows, allow });
  for (const [file, text] of Object.entries(files)) {
    if (!/^content\/articles\//.test(file)) continue;
    let doc; try { doc = parseDoc(text); } catch (e) { issues.push(`${file}: ${e.message}`); continue; }
    const { data, body } = doc;
    for (const i of editorialIssues(data, body, evidenceRows)) issues.push(`${file}: ${i}`);
    if (!data.title) issues.push(`${file}: missing title`);
    const dl = String(data.description || '').length;
    if (dl < 150 || dl > 160) issues.push(`${file}: description is ${dl} characters (must be 150-160)`);
    const aw = words(data.answer);
    if (aw < 40 || aw > 60) issues.push(`${file}: answer is ${aw} words (must be 40-60)`);
    if (!(data.claims || []).length) issues.push(`${file}: no claims listed`);
    for (const c of data.claims || []) if (!(c.evidence || []).length) issues.push(`${file}: claim without evidence: "${c.text.slice(0, 80)}"`);
    if (!markerIds(body).length) issues.push(`${file}: body has no [^E#] evidence markers`);
    if (words(body) < 300) issues.push(`${file}: body too short`);
    for (const i of styleIssues(data, body)) issues.push(`${file}: ${i}`);
    for (const n of uncoveredNumbers(data, `${body}\n${data.answer || ''}\n${(data.faq || []).map((f) => f.a).join('\n')}`)) issues.push(`${file}: number "${n}" not covered by any claim text`);
    // Social copy must stay within the article's claims (numbers especially).
    for (const [sf, st] of Object.entries(files)) {
      if (!sf.startsWith(`content/social/${data.slug}/`)) continue;
      try { const s = parseDoc(st); for (const n of uncoveredNumbers(data, `${s.data.hook || ''}\n${s.body}`)) issues.push(`${sf}: number "${n}" not covered by an article claim`); if (words(s.body) < 30) issues.push(`${sf}: body too short`); }
      catch (e) { issues.push(`${sf}: ${e.message}`); }
    }
  }
  return [...new Set(issues)];
}

/** Reconstructs writer JSON from repo files (for gate self-revision). */
export function rawFromFiles(files, slug) {
  const a = parseDoc(files[`content/articles/${slug}.md`]);
  const s = (k) => { const t = files[`content/social/${slug}/${k}.md`]; if (!t) return null; const d = parseDoc(t); return { hook: d.data.hook || '', body: d.body }; };
  return { ...a.data, body: a.body, linkedin: s('linkedin'), youtube: s('youtube') };
}
