// Credit memo assembly. Every figure, table and the recommendation come from the deterministic engine; the model
// supplies only prose (summary, rationale, risks/mitigants, conditions). Like the kit's memo/grounding.ts, each
// number in that prose must trace to an engine output or the email, or the draft is rejected.
const NUM = /\d[\d,]*(?:\.\d+)?/g;
const normTok = (s) => s.replace(/,/g, '').replace(/^0+(?=\d)/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
export const numberTokens = (text) => (String(text).match(NUM) || []).map(normTok);
const REF = /\[(?:[ECP]\d{1,3})(?:\s*,\s*[ECP]\d{1,3})*\]/g;

/** Every plain-text rendering a reader might use for a figure: raw, percent, bps, $M, $K at 0–2 dp. */
export function renderings(v) {
  const a = Math.abs(v);
  const out = new Set();
  for (const x of [a, a * 100, a / 1e6, a / 1e3]) for (const dp of [0, 1, 2]) out.add(normTok(x.toFixed(dp)));
  out.add(normTok((a * 10000).toFixed(0)));
  return out;
}

function walkNumbers(obj, acc = []) {
  if (typeof obj === 'number' && Number.isFinite(obj)) acc.push(obj);
  else if (typeof obj === 'string') acc.push(...numberTokens(obj).map(Number));
  else if (Array.isArray(obj)) obj.forEach((x) => walkNumbers(x, acc));
  else if (obj && typeof obj === 'object') Object.values(obj).forEach((x) => walkNumbers(x, acc));
  return acc;
}

/** Returns the numbers in `text` that don't trace to `facts` (any JSON). Small integers (≤ 20) are allowed. */
export function ungroundedNumbers(text, facts) {
  const ok = new Set();
  for (const v of walkNumbers(facts)) for (const r of renderings(v)) ok.add(r);
  const clean = String(text).replace(REF, ' ').replace(/NBL-[A-Z0-9]{6}/g, ' ');
  return [...new Set(numberTokens(clean).filter((t) => !ok.has(t) && !(/^\d+$/.test(t) && Number(t) <= 20)))];
}

/** Citation ids used in the text that don't exist. */
export function unknownRefs(text, known) {
  const ids = (String(text).match(REF) || []).flatMap((m) => m.slice(1, -1).split(',').map((s) => s.trim()));
  return [...new Set(ids.filter((id) => !known.has(id)))];
}
