// What already exists in the site repo (content/articles + content/projects on the base branch), read through the
// GitHub contents API, so discover/draft never duplicate existing writing. The repo is public, so this works
// without a token (lower rate limit).
import { parseDoc } from './content.js';
import { repoName, BASE_BRANCH } from './github.js';

async function get(route, env, fetchImpl, raw = false) {
  const res = await fetchImpl(`https://api.github.com${route}`, {
    headers: { ...(env.GITHUB_TOKEN ? { authorization: `Bearer ${env.GITHUB_TOKEN}` } : {}), accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'user-agent': 'nolangrout-engine' },
    signal: AbortSignal.timeout(30_000)
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub ${route.split('?')[0]} -> ${res.status}`);
  return raw ? res.text() : res.json();
}

export async function readRepoFile(rel, { env = process.env, fetchImpl = globalThis.fetch, ref } = {}) {
  return get(`/repos/${repoName(env)}/contents/${rel}?ref=${encodeURIComponent(ref || BASE_BRANCH(env))}`, env, fetchImpl, true);
}

/**
 * Is this accomplishment already covered by an existing article (ANY status, drafts included)?
 * Covered = half or more of its evidence refs are cited by one article, or its title closely matches one.
 */
export function coveredBy(acc, refs, articles, { overlap = 0.5, titleSim = 0.5, jaccard }) {
  for (const a of articles) {
    if (sameIntent(acc, a)) return { slug: a.slug, why: 'same editorial intent' };
    const set = new Set(a.refs || []);
    const shared = refs.filter((r) => set.has(r)).length;
    if (refs.length && shared / refs.length >= overlap) return { slug: a.slug, why: `${shared}/${refs.length} evidence items already cited` };
    for (const k of [a.title, a.primary_keyword].filter(Boolean)) if (jaccard(acc.title, k) >= titleSim) return { slug: a.slug, why: `title matches "${k}"` };
  }
  return null;
}

export async function existingContent({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const out = { articles: [], projects: [] };
  for (const dir of ['articles', 'projects']) {
    let files;
    try { files = await get(`/repos/${repoName(env)}/contents/content/${dir}?ref=${BASE_BRANCH(env)}`, env, fetchImpl); } catch { continue; }
    for (const f of Array.isArray(files) ? files : []) {
      if (!/\.md$/.test(f.name)) continue;
      const slug = f.name.replace(/\.md$/, '');
      try {
        const { data } = parseDoc(await get(`/repos/${repoName(env)}/contents/content/${dir}/${f.name}?ref=${BASE_BRANCH(env)}`, env, fetchImpl, true));
        out[dir].push({ slug, title: data.title || slug, status: data.status || null, primary_keyword: data.primary_keyword || '', project: data.project || data.slug || null, summary: data.summary || data.description || '', refs: (Array.isArray(data.evidence) ? data.evidence : []).map((e) => e && String(e.ref)).filter(Boolean) });
      } catch { out[dir].push({ slug, title: slug }); }
    }
  }
  return out;
}

// Prestyj is read-only inventory, never a source of copy. Require an explicit coverage assertion.
export async function editorialInventory({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  if (env.PRESTYJ_EDITORIAL_INVENTORY !== 'github') throw new Error('Prestyj editorial inventory coverage not configured');
  const repo = repoName(env);
  const partner = 'Gahroot/Prestyj-website';
  const getRequired = async (route, raw) => {
    const value = await get(route, env, fetchImpl, raw);
    if (value == null) throw new Error('Editorial inventory unavailable');
    return value;
  };
  const bounded = (value) => {
    if (!Array.isArray(value) || value.length >= 100) throw new Error('Editorial PR inventory incomplete');
    return value;
  };
  const metadata = (f) => ({ slug: f.replace(/\.(md|mdx)$/, '').split('/').at(-1), title: f.replace(/\.(md|mdx)$/, '').split('/').at(-1).replaceAll('-', ' ') });
  const articles = [], projects = [];
  const readArticle = async (rel, ref) => {
    const { data, body } = parseDoc(await getRequired(`/repos/${repo}/contents/${rel}?ref=${encodeURIComponent(ref)}`, true));
    return { ...metadata(rel), ...data, body, refs: (data.evidence || []).map((item) => item.ref) };
  };
  for (const dir of ['articles', 'projects']) {
    const list = await getRequired(`/repos/${repo}/contents/content/${dir}?ref=${encodeURIComponent(BASE_BRANCH(env))}`);
    if (!Array.isArray(list) || list.length >= 1000 || list.some((f) => f.type === 'dir')) throw new Error('Bookin inventory incomplete');
    for (const f of list.filter((f) => /\.md$/.test(f.name))) {
      if (dir === 'projects') projects.push(metadata(f.name));
      else articles.push(await readArticle(f.path, BASE_BRANCH(env)));
    }
  }
  const partnerPath = (rel) => /^content\/(blog|drafts)\/[^?#]+\.mdx?$/.test(rel);
  const partnerRecord = async (rel, ref) => {
    const item = { ...metadata(rel), partner: true };
    const raw = await getRequired(`/repos/${partner}/contents/${rel}?ref=${encodeURIComponent(ref)}`, true);
    const { data } = parseDoc(raw);
    return { ...item, title: data.title || item.title, primary_keyword: data.primary_keyword || data.primaryKeyword, editorial_intent: data.editorial_intent || data.editorialIntent, answer: typeof data.answer === 'string' ? data.answer : undefined };
  };
  // Include nested drafts without downloading or exposing Prestyj's entire article corpus.
  const revision = await getRequired(`/repos/${partner}/commits/main`);
  if (!/^[a-f0-9]{40}$/.test(revision.sha)) throw new Error('Prestyj revision unknown');
  const tree = await getRequired(`/repos/${partner}/git/trees/${revision.sha}?recursive=1`);
  if (tree.truncated !== false || !Array.isArray(tree.tree) || !tree.tree.some((f) => f.path === 'content/drafts')) throw new Error('Prestyj inventory incomplete');
  const paths = tree.tree.filter((f) => f.type === 'blob' && partnerPath(f.path));
  for (let i = 0; i < paths.length; i += 8) {
    articles.push(...await Promise.all(paths.slice(i, i + 8).map((f) => partnerRecord(f.path, revision.sha))));
  }
  for (const name of [repo, partner]) {
    const prs = bounded(await getRequired(`/repos/${name}/pulls?state=open&per_page=100`));
    for (const pr of prs) {
      const files = bounded(await getRequired(`/repos/${name}/pulls/${pr.number}/files?per_page=100`));
      for (const f of files.filter((f) => f.status !== 'removed' && (name === repo ? /^content\/articles\/[^/]+\.md$/ : /^content\/(blog|drafts)\/[^?#]+\.mdx?$/).test(f.filename))) {
        if (name === repo) articles.push({ ...(await readArticle(f.filename, pr.head.sha)), pr: pr.number });
        else articles.push(await partnerRecord(f.filename, pr.head.sha));
      }
    }
  }
  return { articles, projects };
}

const normalized = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const sameIntent = (a, b) => Boolean(a.editorial_intent && a.editorial_intent === b.editorial_intent);
export function repeatsArticle(candidate, articles, similarity) {
  const answer = normalized(candidate.answer);
  const words = normalized(candidate.body).split(' ');
  return articles.some((a) => {
    if ((candidate.slug && a.slug === candidate.slug) || sameIntent(candidate, a)) return true;
    if ([a.title, a.primary_keyword].some((t) => t && [candidate.title, candidate.primary_keyword].some((v) => v && similarity(t, v) >= 0.6))) return true;
    const prior = normalized(a.answer);
    if (answer && prior && (answer === prior || similarity(answer, prior) >= 0.85)) return true;
    if (!a.body) return false;
    const old = ` ${normalized(a.body)} `;
    return words.some((_, i) => i + 18 <= words.length && old.includes(` ${words.slice(i, i + 18).join(' ')} `));
  });
}
