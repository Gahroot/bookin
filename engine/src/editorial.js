import briefs from '../config/editorial-topics.json' with { type: 'json' };

const token = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ownerDecisions = Object.fromEntries(Object.entries(briefs).map(([id, brief]) => [id, brief.decision]));
export const resolveBrief = (id) => Object.hasOwn(briefs, id) ? briefs[id] : null;
export const isAccomplishedWork = (id) => typeof id === 'string' && /^accomplished-work\/[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);

export const isEditorialIntent = (id) => Boolean(resolveBrief(id) || isAccomplishedWork(id));
export const briefText = (brief) => [
  `Decision: ${brief.decision}`, `Delegate to AI: ${brief.delegate}`, `Keep human: ${brief.human}`,
  `Tradeoff: ${brief.tradeoff}`, `When to leave it alone: ${brief.stop}`
].join('\n');

export function editorialIntent({ topic, subtopic, decision }) {
  if (![topic, subtopic, decision].every((value) => typeof value === 'string' && value.length <= 64 && token.test(value))) return null;
  const id = `${topic}/${subtopic}/${decision}`;
  return isEditorialIntent(id) ? id : null;
}
