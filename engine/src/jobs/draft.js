import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { writeArticle, reviseArticle, buildFiles, localCheck } from '../article.js';

export const LOCAL_ROUNDS = 2;
const B64 = 'base64:';

export async function writeFilesTo(dir, files) {
  for (const [rel, content] of Object.entries(files)) {
    const p = path.join(dir, rel);
    await mkdir(path.dirname(p), { recursive: true });
    await writeFile(p, content.startsWith(B64) ? Buffer.from(content.slice(B64.length), 'base64') : content);
  }
}

/** Writes + locally self-revises. Returns { ok, raw, built, issues }. */
export async function produce({ acc, entries, rows, project, today, slug, raw: start, feedback = [], exemplar = null, db, env, log, completeImpl, rounds = LOCAL_ROUNDS }) {
  let raw = start || await writeArticle({ acc, entries, db, env, log, exemplar, completeImpl });
  let issues = feedback;
  for (let round = 0; ; round++) {
    if (issues.length) {
      if (round > rounds) break;
      raw = await reviseArticle({ raw, entries, feedback: issues, editorialIntent: acc.editorial_intent, db, env, log, completeImpl });
    }
    const built = buildFiles(raw, { slug, entries, project, today, editorialIntent: acc.editorial_intent });
    issues = localCheck(built.files, rows);
    slug = slug || built.slug;
    if (!issues.length) return { ok: true, raw, built, issues };
    if (round >= rounds) return { ok: false, raw, built, issues };
  }
  return { ok: false, raw, built: null, issues };
}
