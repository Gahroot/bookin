// extract_deal: the model fills a strict schema from the broker email; this module validates and normalizes it,
// verifies every source quote against the email text (pinning it to a line), and flags missing or odd fields.
// Same idea as the Credit Desk kit's intake/extract.ts + verify.ts: values must be stated, quotes must be verbatim.
import crypto from 'node:crypto';

const MONEY = ['loan_amount', 'senior_loan_amount', 'purchase_price', 'capex_budget', 'total_cost', 'as_is_value', 'noi'];
const RATES = ['fixed_rate', 'index_rate', 'senior_rate'];
const TEXT = ['property_name', 'city', 'sponsor_name', 'broker_name', 'broker_firm', 'index_name'];
export const FIELDS = ['property_name', 'property_type', 'city', 'state', 'units', 'square_feet', 'year_built', 'occupancy', 'product', 'purpose',
  'loan_amount', 'senior_loan_amount', 'senior_rate', 'purchase_price', 'capex_budget', 'total_cost', 'as_is_value', 'noi',
  'rate_type', 'fixed_rate', 'index_name', 'index_rate', 'spread_bps', 'term_months', 'amort_years', 'sponsor_name', 'broker_name', 'broker_firm'];
export const LABELS = {
  property_name: 'Property', property_type: 'Property type', city: 'City', state: 'State', units: 'Units / keys', square_feet: 'Square feet', year_built: 'Year built',
  occupancy: 'Occupancy', product: 'Product', purpose: 'Purpose', loan_amount: 'Loan request', senior_loan_amount: 'Senior loan ahead', senior_rate: 'Senior loan rate',
  purchase_price: 'Purchase price', capex_budget: 'Capex budget', total_cost: 'Total cost', as_is_value: 'As-is value', noi: 'NOI (in place)', rate_type: 'Rate type',
  fixed_rate: 'Fixed rate', index_name: 'Index', index_rate: 'Index rate', spread_bps: 'Spread', term_months: 'Term', amort_years: 'Amortization',
  sponsor_name: 'Sponsor', broker_name: 'Broker', broker_firm: 'Brokerage',
};
const TYPES = ['multifamily', 'industrial', 'self_storage', 'retail', 'hospitality', 'office', 'other'];
const PRODUCTS = ['senior_bridge', 'mezzanine', 'other'];
const PURPOSES = ['acquisition', 'refinance', 'recapitalization', 'construction', 'other'];

const num = (d) => ({ type: ['number', 'null'], description: d });
const int = (d) => ({ type: ['integer', 'null'], description: d });
const str = (d) => ({ type: ['string', 'null'], description: d });
const en = (vals, d) => ({ type: ['string', 'null'], enum: [...vals, null], description: d });

export const EXTRACT_PARAMETERS = {
  type: 'object', additionalProperties: false,
  required: ['email_text', ...FIELDS, 'sources'],
  properties: {
    email_text: { type: 'string', description: 'Leave empty ("") when the email is in the user\'s latest message: the tool reads it directly. Only for an email from an earlier message, copy it verbatim.' },
    property_name: str('Property name as stated'), property_type: en(TYPES, 'Property type'), city: str('City'), state: str('US state, 2-letter code'),
    units: int('Residential units, hotel keys or storage units'), square_feet: int('Rentable square feet'), year_built: int('Year built'),
    occupancy: num('Occupancy as a decimal (91% → 0.91)'),
    product: en(PRODUCTS, 'senior_bridge for a first-lien bridge loan, mezzanine for mezz / subordinate debt'),
    purpose: en(PURPOSES, 'Loan purpose'),
    loan_amount: num('Requested loan in US dollars (18.5 million → 18500000). For mezzanine, the mezz amount only.'),
    senior_loan_amount: num('Mezzanine only: senior loan ahead of the mezz, US dollars'), senior_rate: num('Mezzanine only: senior loan rate as a decimal'),
    purchase_price: num('Purchase price, US dollars'), capex_budget: num('Capex / renovation / PIP budget, US dollars'),
    total_cost: num('Total cost only if the email states it, US dollars'), as_is_value: num('As-is value or appraisal, US dollars'),
    noi: num('In-place / T-12 net operating income per year, US dollars. Not pro forma.'),
    rate_type: en(['fixed', 'floating'], 'Rate type of the requested loan'), fixed_rate: num('Fixed rate as a decimal (12.5% → 0.125)'),
    index_name: str('Floating index name, e.g. SOFR'), index_rate: num('Index level as a decimal, only if stated'), spread_bps: num('Floating spread in basis points (S+340 → 340)'),
    term_months: int('Initial term in months (2 years → 24), excluding extension options'), amort_years: int('Amortization in years; 0 if interest-only'),
    sponsor_name: str('Sponsor / borrower'), broker_name: str('Broker who sent the email'), broker_firm: str('Broker firm'),
    sources: {
      type: 'array', description: 'One entry per non-null field: the shortest verbatim snippet of the email that states it.',
      items: { type: 'object', additionalProperties: false, required: ['field', 'quote'], properties: { field: { type: 'string', enum: FIELDS }, quote: { type: 'string' } } },
    },
  },
};

const STATES = { alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT', delaware: 'DE', 'district of columbia': 'DC', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY', 'puerto rico': 'PR' };
const CODES = new Set(Object.values(STATES));

/** Whitespace, quote and dash differences don't count against a verbatim quote. */
export const norm = (s) => String(s ?? '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2012-\u2015\u2212]/g, '-').replace(/[\s\u00a0]+/g, ' ').trim().toLowerCase();

/** Finds the 1-based email line holding the quote (or the first line of a multi-line quote). */
export function locate(lines, quote) {
  const q = norm(quote);
  if (q.length < 3) return null;
  for (let i = 0; i < lines.length; i++) if (norm(lines[i]).includes(q)) return i + 1;
  for (let i = 0; i < lines.length; i++) {
    let joined = '';
    for (let j = i; j < Math.min(lines.length, i + 4); j++) { joined = norm(`${joined} ${lines[j]}`); if (joined.includes(q)) return i + 1; }
  }
  return null;
}

const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/** Validates and normalizes the model's extraction. Pure: returns { deal, fields, flags, missing, citations }. */
export function normalize(args) {
  const a = args && typeof args === 'object' ? args : {};
  const email = typeof a.email_text === 'string' ? a.email_text.slice(0, 4000) : '';
  const lines = email.replace(/\r\n/g, '\n').split('\n');
  const flags = [];
  const deal = {};
  for (const k of TEXT) deal[k] = typeof a[k] === 'string' && a[k].trim() ? a[k].trim().slice(0, 120) : null;
  deal.property_type = TYPES.includes(a.property_type) ? a.property_type : null;
  deal.product = PRODUCTS.includes(a.product) ? a.product : null;
  deal.purpose = PURPOSES.includes(a.purpose) ? a.purpose : null;
  deal.rate_type = a.rate_type === 'fixed' || a.rate_type === 'floating' ? a.rate_type : null;

  const st = typeof a.state === 'string' ? a.state.trim() : '';
  deal.state = CODES.has(st.toUpperCase()) ? st.toUpperCase() : STATES[st.toLowerCase()] || null;
  if (st && !deal.state) flags.push(`State "${st.slice(0, 30)}" is not a US state code`);

  for (const k of MONEY) {
    let v = finite(a[k]) ? a[k] : null;
    if (v != null && v <= 0) { flags.push(`${LABELS[k]} must be positive; ignored`); v = null; }
    if (v != null && v < 1000) { flags.push(`${LABELS[k]} of ${v} read as $${v} million`); v *= 1_000_000; }
    deal[k] = v == null ? null : Math.round(v);
  }
  for (const k of [...RATES, 'occupancy']) {
    let v = finite(a[k]) ? a[k] : null;
    if (v != null && v > 1) { flags.push(`${LABELS[k]} ${v} read as ${v}%`); v = v / 100; }
    if (v != null && v < 0) v = null;
    deal[k] = v == null ? null : Math.round(v * 1e6) / 1e6;
  }
  let spread = finite(a.spread_bps) ? a.spread_bps : null;
  if (spread != null && spread > 0 && spread < 20) { flags.push(`Spread ${spread} read as ${spread}% (${Math.round(spread * 100)} bps)`); spread *= 100; }
  deal.spread_bps = spread == null || spread < 0 ? null : Math.round(spread);
  for (const k of ['units', 'square_feet', 'year_built', 'term_months', 'amort_years']) deal[k] = finite(a[k]) && a[k] >= 0 ? Math.round(a[k]) : null;
  if (deal.year_built != null && (deal.year_built < 1800 || deal.year_built > 2030)) { flags.push(`Year built ${deal.year_built} looks wrong; ignored`); deal.year_built = null; }
  if (deal.rate_type == null) deal.rate_type = deal.spread_bps != null ? 'floating' : deal.fixed_rate != null ? 'fixed' : null;

  // Deterministic derivations, labeled as such.
  const derived = [];
  if (deal.total_cost == null && deal.purchase_price != null) {
    deal.total_cost = deal.purchase_price + (deal.capex_budget || 0);
    derived.push(deal.capex_budget ? 'Total cost = purchase price + capex budget (computed by the tool)' : 'Total cost = purchase price (computed by the tool)');
  }
  if (deal.product !== 'mezzanine') { deal.senior_loan_amount = null; deal.senior_rate = null; }

  // Sanity checks.
  if (deal.loan_amount && deal.as_is_value && deal.loan_amount + (deal.senior_loan_amount || 0) > deal.as_is_value) flags.push('Total debt is larger than the as-is value');
  if (deal.noi && deal.as_is_value && deal.noi > deal.as_is_value * 0.2) flags.push('NOI is more than 20% of value: check it is annual and in-place');
  if (deal.occupancy != null && deal.occupancy > 1) flags.push('Occupancy above 100%');
  if (deal.product === 'mezzanine' && deal.senior_loan_amount == null) flags.push('Mezzanine request without the senior loan amount');

  // Quote verification: every source must appear verbatim in the email; the line becomes its citation id.
  const fields = {};
  const used = new Map();
  for (const s of Array.isArray(a.sources) ? a.sources.slice(0, 60) : []) {
    if (!s || !FIELDS.includes(s.field) || typeof s.quote !== 'string') continue;
    const line = locate(lines, s.quote);
    const f = (fields[s.field] ||= { label: LABELS[s.field], sources: [], verified: false });
    if (line) { f.verified = true; if (!f.sources.includes(`E${line}`)) f.sources.push(`E${line}`); used.set(line, lines[line - 1].trim()); }
  }
  const unverified = [];
  for (const k of FIELDS) {
    if (deal[k] == null) continue;
    fields[k] ||= { label: LABELS[k], sources: [], verified: false };
    fields[k].value = deal[k];
    if (!fields[k].verified && !(k === 'total_cost' && derived.length)) unverified.push(LABELS[k]);
  }
  for (const k of Object.keys(fields)) if (fields[k].value === undefined) delete fields[k];
  if (unverified.length) flags.push(`No verbatim quote found in the email for: ${unverified.join(', ')}`);

  const critical = [['product', 'Product (senior bridge or mezzanine)'], ['property_type', 'Property type'], ['state', 'State'], ['purpose', 'Purpose'], ['loan_amount', 'Loan request'],
    ['as_is_value', 'As-is value'], ['noi', 'In-place NOI'], ['term_months', 'Term']];
  const missing = critical.filter(([k]) => deal[k] == null).map(([, l]) => l);
  if (deal.fixed_rate == null && deal.spread_bps == null) missing.push('Interest rate');
  if (deal.product === 'mezzanine' && deal.senior_loan_amount == null) missing.push('Senior loan amount');
  const helpful = [['sponsor_name', 'Sponsor'], ['occupancy', 'Occupancy'], ['year_built', 'Year built']].filter(([k]) => deal[k] == null).map(([, l]) => l);
  if (deal.units == null && deal.square_feet == null) helpful.push('Units or square feet');
  if (deal.total_cost == null && deal.purpose === 'acquisition') helpful.push('Purchase price');
  if (deal.product === 'mezzanine' && deal.senior_rate == null) helpful.push('Senior loan rate');

  const id = `NBL-${crypto.createHash('sha256').update(JSON.stringify(deal)).digest('hex').slice(0, 6).toUpperCase()}`;
  const citations = [...used.entries()].sort((x, y) => x[0] - y[0]).map(([line, text]) => ({ id: `E${line}`, title: `Broker email, line ${line}`, quote: text.slice(0, 240), source: 'Synthetic broker email' }));
  return { id, deal, fields, flags, derived, missing, helpful, citations, lineCount: lines.length };
}
