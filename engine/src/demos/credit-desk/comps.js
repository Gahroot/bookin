// Synthetic sale comps (invented properties and prices). Deal-independent by design, so they are a genuine
// cross-check on the broker's value, not an echo of it. Implied values are computed with the decimal engine.
import * as D from './decimal.js';
import { usd, pct } from './format.js';

// [name, months ago, size (units/keys or SF), price, cap rate]
const SETS = {
  multifamily: { unit: 'unit', rows: [['Linden Court Apartments', 3, 212, 36_200_000, 0.0598], ['Mariner Flats', 5, 156, 25_900_000, 0.0624], ['Oakhurst Commons', 8, 240, 39_600_000, 0.0611], ['The Wexley', 11, 128, 22_400_000, 0.0587]] },
  industrial: { unit: 'SF', rows: [['Eastgate Distribution II', 2, 386_000, 41_700_000, 0.0668], ['Ridgeway Cross-Dock', 6, 254_000, 28_400_000, 0.0702], ['Sandpiper Logistics Park', 9, 512_000, 52_200_000, 0.0691], ['Halvorsen Commerce Center', 12, 300_000, 33_000_000, 0.0715]] },
  hospitality: { unit: 'key', rows: [['Tidewater Suites', 4, 128, 20_400_000, 0.0861], ['Bayline Hotel & Conference', 7, 176, 30_100_000, 0.0832], ['Marigold Point Inn', 10, 110, 16_700_000, 0.0894], ['Harborview Select', 14, 150, 24_800_000, 0.0847]] },
  self_storage: { unit: 'SF', rows: [['StoreRight Parkway', 3, 92_000, 13_800_000, 0.0612], ['Keepsafe Annex', 7, 74_000, 10_100_000, 0.0638], ['Granite Vault Storage', 10, 118_000, 17_400_000, 0.0629]] },
  retail: { unit: 'SF', rows: [['Willow Creek Marketplace', 4, 118_000, 27_100_000, 0.0702], ['Fairview Commons', 8, 86_000, 18_900_000, 0.0731], ['Brookstone Plaza', 13, 142_000, 30_600_000, 0.0718]] },
  office: { unit: 'SF', rows: [['Commerce Tower East', 5, 210_000, 39_900_000, 0.0912], ['Meridian Place', 9, 160_000, 27_200_000, 0.0948], ['One Lakeshore Center', 15, 245_000, 41_600_000, 0.0975]] },
};

const median = (xs) => {
  const s = [...xs].sort((a, b) => D.cmp(a, b));
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : D.div(D.add(s[m - 1], s[m]), 2);
};

/** Comps for a deal's property type, with value cross-checks against the broker's as-is value. */
export function pullComps(deal) {
  const set = SETS[deal.property_type];
  if (!set) return { ok: false, reason: 'No synthetic comps for this property type.', comps: [], citations: [] };
  const market = [deal.city, deal.state].filter(Boolean).join(', ') || 'the subject market';
  const comps = set.rows.map(([name, ago, size, price, cap], i) => ({
    id: `C${i + 1}`, name, market: `${market} metro (synthetic)`, sold: `${ago} months ago`, size: `${size.toLocaleString('en-US')} ${set.unit === 'SF' ? 'SF' : `${set.unit}s`}`,
    price, price_per: D.toNum(D.div(price, size), set.unit === 'SF' ? 2 : 0), cap_rate: cap,
  }));
  const medCap = median(comps.map((c) => D.dec(c.cap_rate)));
  const medPer = median(comps.map((c) => D.dec(c.price_per)));
  const subjectSize = set.unit === 'SF' ? deal.square_feet : deal.units;
  const byCap = deal.noi ? D.div(deal.noi, medCap) : null;
  const byPer = subjectSize ? D.mul(medPer, subjectSize) : null;
  const vs = (v) => (v && deal.as_is_value ? D.toNum(D.sub(D.div(deal.as_is_value, v), 1), 4) : null);
  const capVs = vs(byCap);
  const out = {
    ok: true,
    note: 'Synthetic comps for illustration. Not real transactions.',
    basis: `price per ${set.unit}`,
    comps,
    median_cap_rate: D.toNum(medCap, 4),
    median_price_per: D.toNum(medPer, 2),
    implied_value_by_cap_rate: byCap ? D.toNum(byCap, 0) : null,
    implied_value_by_price_per: byPer ? D.toNum(byPer, 0) : null,
    broker_value: deal.as_is_value,
    broker_value_vs_cap_rate_value: capVs,
    broker_value_vs_price_per_value: vs(byPer),
    flag: capVs != null && capVs > 0.1 ? `Broker value is ${pct(capVs)} above the comp-implied value of ${usd(D.toNum(byCap, 0))} at the ${pct(D.toNum(medCap, 4), 2)} median cap rate` : null,
  };
  const citations = comps.map((c) => ({ id: c.id, title: `Synthetic sale comp: ${c.name}`, quote: `${c.size}, ${usd(c.price)}, ${pct(c.cap_rate, 2)} cap, sold ${c.sold}`, source: 'Synthetic comps set' }));
  return { ...out, citations };
}
