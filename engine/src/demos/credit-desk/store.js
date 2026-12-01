// In-memory deal store: extract_deal saves the normalized deal; later tools look it up by deal_id, so the model
// never has to copy figures between tools. Bounded; on an engine restart the model simply re-extracts.
const MAX = 500;
const deals = new Map();

export function saveDeal(id, record) {
  deals.delete(id);
  deals.set(id, record);
  while (deals.size > MAX) deals.delete(deals.keys().next().value);
}
export function getDeal(id) {
  const r = deals.get(String(id || '').trim().toUpperCase());
  if (!r) throw new Error('Unknown deal_id (the engine may have restarted). Call extract_deal again with the broker email from this conversation.');
  return r;
}
export const clearDeals = () => deals.clear();
