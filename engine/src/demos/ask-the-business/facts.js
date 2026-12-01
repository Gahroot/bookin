// Deterministic fact layer for "Ask the Business", modelled on Triten OS:
// resolve globally (authority policy, corrections, freshness) and only then authorize for the role.
// A hidden selected value is never replaced by a visible lower-authority one.
import { ASSERTIONS, DOCUMENTS, EVIDENCE, LEASES, NOW, PREDICATES, PROPERTIES, ROLES, SOURCES, WORK_ORDERS } from './data.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86_400_000;
const days = (from, to) => (Date.parse(to) - Date.parse(from)) / DAY;
const addDays = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
const validDate = (d) => DATE_RE.test(d) && !Number.isNaN(Date.parse(d));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fmtDate(d) {
  const [y, m, day] = d.split('-').map(Number);
  return `${day} ${MONTHS[m - 1]} ${y}`;
}
const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;

export function display(predicate, value) {
  if (value == null) return null;
  switch (PREDICATES[predicate] ? PREDICATES[predicate].unit : 'count') {
    case 'pct': return `${value.toFixed(1)}%`;
    case 'pct_signed': return value > 0 ? `${value.toFixed(1)}% over budget` : value < 0 ? `${Math.abs(value).toFixed(1)}% under budget` : 'on budget';
    case 'usd': return money(value);
    case 'date': return fmtDate(value);
    case 'x': return `${value.toFixed(2)}x`;
    default: return String(value);
  }
}

/** Valid time (when it was true) and known time (what we had recorded by then). */
export function asOf(args = {}) {
  const notes = [];
  let known = args.known_at || NOW;
  if (!validDate(known)) throw new Error('known_at must be a date like 2026-09-01');
  if (known > NOW) { notes.push(`Nothing was recorded after ${fmtDate(NOW)}, so known time is ${fmtDate(NOW)}.`); known = NOW; }
  const valid = args.valid_at || known;
  if (!validDate(valid)) throw new Error('valid_at must be a date like 2026-09-01');
  return { valid, known, notes };
}

export function roleOf(key) {
  const r = ROLES[key];
  if (!r) throw new Error('role must be asset_manager or leasing_agent');
  return { key, ...r };
}
const canSee = (role, labels) => labels.every((l) => role.labels.includes(l));

export function findProperty(q) {
  const s = String(q || '').trim().toLowerCase();
  if (!s) return null;
  return PROPERTIES.find((p) => p.id.toLowerCase() === s || p.name.toLowerCase() === s)
    || PROPERTIES.find((p) => s.includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(s)) || null;
}
const propName = (id) => (PROPERTIES.find((p) => p.id === id) || { name: id }).name;

/** Resolution without any role: the one answer policy selects, its disagreements and superseded corrections. */
export function resolveFact(entity, predicate, { valid, known }) {
  const def = PREDICATES[predicate];
  const cands = ASSERTIONS.filter((a) => a.entity === entity && a.predicate === predicate && a.known_at <= known
    && a.valid_from <= valid && (!a.valid_to || valid < a.valid_to));
  if (!cands.length) return { status: 'no_evidence', selected: null, conflicts: [], agreeing: [], revisions: [] };
  const bySource = new Map();
  for (const a of cands) bySource.set(a.source, [...(bySource.get(a.source) || []), a]);
  const current = [];
  const revisions = [];
  for (const list of bySource.values()) {
    // Per source: the latest state in valid time, and of that, the latest correction in known time.
    list.sort((x, y) => y.valid_from.localeCompare(x.valid_from) || y.known_at.localeCompare(x.known_at));
    const [top, ...rest] = list;
    current.push(top);
    for (const a of rest) if (a.valid_from === top.valid_from) revisions.push({ ...a, replaced_by: top.id });
  }
  const rank = (a) => { const i = def.authority.indexOf(a.source); return i < 0 ? 99 : i; };
  current.sort((x, y) => rank(x) - rank(y) || y.valid_from.localeCompare(x.valid_from));
  const [selected, ...others] = current;
  const conflicts = others.filter((a) => a.value !== selected.value);
  const agreeing = others.filter((a) => a.value === selected.value);
  let status = conflicts.length ? 'conflicted' : 'verified';
  if (def.maxAgeDays && days(selected.valid_from, valid) > def.maxAgeDays) status = 'stale';
  return { status, selected, conflicts, agreeing, revisions };
}

function quoteFor(a) {
  const doc = DOCUMENTS.find((d) => d.id === a.evidence);
  if (doc) {
    const name = PROPERTIES.find((p) => p.id === a.entity);
    const lease = LEASES.find((l) => l.id === a.entity);
    const hint = a.predicate === 'lease_rent' ? 'Base rent' : a.predicate === 'lease_expiry' ? 'term' : name ? name.name : lease ? lease.tenant.split(' ')[0] : '';
    return doc.passages.find((p) => hint && p.includes(hint)) || doc.passages[0];
  }
  const subject = PROPERTIES.find((p) => p.id === a.entity) ? propName(a.entity) : (LEASES.find((l) => l.id === a.entity) || {}).tenant || a.entity;
  return `${subject} · ${PREDICATES[a.predicate].label}: ${display(a.predicate, a.value)} (valid from ${fmtDate(a.valid_from)})`;
}

export function citationFor(a, note) {
  const ev = EVIDENCE[a.evidence];
  return { id: a.id, title: `${ev.title} [${a.evidence}]${note ? ` (${note})` : ''}`, quote: quoteFor(a), source: SOURCES[a.source] || a.source };
}

const RESTRICTED_REASON = (role, scope) => `The ${role.name} role cannot see ${scope} data.`;
const UNAVAILABLE_REASON = 'The record that governs this answer is not available to your role. A lower-authority copy is never shown in its place.';

/** Resolve, then authorize for `role`. Value-free unless every result-determining member is visible. */
export function project(entity, predicate, at, role) {
  const def = PREDICATES[predicate];
  const base = { metric: predicate, label: def.label };
  if (!role.labels.includes(def.scope)) return { ...base, status: 'permission_restricted', value: null, reason: RESTRICTED_REASON(role, def.scope), citations: [] };
  const r = resolveFact(entity, predicate, at);
  if (r.status === 'no_evidence') return { ...base, status: 'no_evidence', value: null, reason: 'No record or document holds this fact for that date.', citations: [] };
  if ([r.selected, ...r.conflicts].some((a) => !canSee(role, a.labels))) return { ...base, status: 'unavailable', value: null, reason: UNAVAILABLE_REASON, citations: [] };
  const s = r.selected;
  const revisions = r.revisions.filter((a) => canSee(role, a.labels));
  const citations = [citationFor(s), ...r.agreeing.filter((a) => canSee(role, a.labels)).map((a) => citationFor(a, 'agrees')),
    ...r.conflicts.map((a) => citationFor(a, 'disagrees, lower authority')), ...revisions.map((a) => citationFor(a, 'superseded by a correction'))];
  for (const a of [s, ...revisions]) {
    if (a.explained_by && EVIDENCE[a.explained_by] && canSee(role, EVIDENCE[a.explained_by].labels)) {
      const doc = DOCUMENTS.find((d) => d.id === a.explained_by);
      citations.push({ id: doc.id, title: doc.title, quote: doc.passages[0], source: 'Document' });
    }
  }
  return {
    ...base, status: r.status, value: s.value, display: display(predicate, s.value), valid_from: s.valid_from, known_at: s.known_at,
    source: SOURCES[s.source], fact_id: s.id, evidence_id: s.evidence, ...(s.lender ? { lender: s.lender } : {}),
    ...(r.status === 'stale' ? { reason: `Latest figure is from ${fmtDate(s.valid_from)}, older than the ${def.maxAgeDays}-day freshness rule.` } : {}),
    ...(r.conflicts.length ? { conflicts: r.conflicts.map((a) => ({ value: display(predicate, a.value), source: SOURCES[a.source], fact_id: a.id })),
      policy: `Authority order for ${def.label.toLowerCase()}: ${def.authority.map((k) => SOURCES[k]).join(' > ')}.` } : {}),
    ...(revisions.length ? { corrected_from: revisions.map((a) => ({ value: display(predicate, a.value), known_at: a.known_at, fact_id: a.id })) } : {}),
    citations: dedupe(citations),
  };
}

export function dedupe(citations) {
  const seen = new Set();
  return citations.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
}

const PRIORITY = { urgent: 0, high: 1, normal: 2 };
/** Work orders open on `valid` as recorded by `known` (the log is entered the same day as each change). */
export function openWorkOrders(property, { valid, known }, role) {
  if (!role.labels.includes('operations')) return { status: 'permission_restricted', value: null, reason: RESTRICTED_REASON(role, 'operations'), items: [], citations: [] };
  const cut = valid < known ? valid : known;
  const items = WORK_ORDERS.filter((w) => w.property === property && w.opened <= cut && !(w.closed && w.closed <= cut))
    .sort((a, b) => PRIORITY[a.priority] - PRIORITY[b.priority] || a.opened.localeCompare(b.opened))
    .map((w) => ({ ...w, age_days: Math.round(days(w.opened, cut)) }));
  return {
    metric: 'open_work_orders', label: 'Open work orders', status: 'verified', value: items.length, display: String(items.length), source: 'Yardi',
    fact_id: `WO-COUNT-${property}`, evidence_id: 'EV-WO', items,
    citations: items.slice(0, 4).map((w) => ({ id: w.id, title: `Work order log [EV-WO]`, quote: `${propName(property)} · ${w.priority} · opened ${fmtDate(w.opened)}: ${w.summary}`, source: 'Yardi' })),
  };
}

export function metricFor(entity, metric, at, role) {
  return metric === 'open_work_orders' ? openWorkOrders(entity, at, role) : project(entity, metric, at, role);
}

// ---------------------------------------------------------------------------------------------
// Portfolio risk ranking (same driver idea as the original /demos/portfolio-risk mock).
const WEIGHTS = { debt: 0.28, occupancy: 0.22, budget: 0.18, delinquency: 0.18, workOrders: 0.14 };
const RISK_SCOPES = ['debt', 'leasing', 'financial', 'operations'];
const clamp01 = (n) => Math.min(1, Math.max(0, n));
const usable = (f) => f.status === 'verified' || f.status === 'conflicted';

export function rankRisks(at, role, limit = 10) {
  const missing = RISK_SCOPES.filter((s) => !role.labels.includes(s));
  if (missing.length) return { status: 'permission_restricted', reason: `Portfolio risk ranking uses ${missing.join(' and ')} data, which the ${role.name} role cannot see.`, rows: [], citations: [] };
  const earlier = { valid: addDays(at.valid, -92), known: at.known };
  const rows = PROPERTIES.map((p) => {
    const drivers = [];
    const flags = [];
    const cites = [];
    const use = (key, label, f, score, text) => {
      if (!usable(f)) { flags.push(`${label}: ${f.status.replace('_', ' ')}${f.reason ? ` (${f.reason})` : ''}`); return; }
      cites.push(...f.citations.slice(0, 1));
      drivers.push({ driver: key, label, display: text, points: Math.round(WEIGHTS[key] * clamp01(score) * 1000) / 10, fact_ids: [f.fact_id] });
    };
    const mat = project(p.id, 'loan_maturity', at, role);
    if (usable(mat)) {
      const months = days(at.valid, mat.value) / 30.44;
      use('debt', 'Debt maturity', mat, (24 - months) / 22, `Loan matures ${mat.display} (${Math.max(0, Math.round(months))} months)`);
    } else use('debt', 'Debt maturity', mat, 0, '');
    const occ = project(p.id, 'occupancy', at, role);
    const occBefore = project(p.id, 'occupancy', earlier, role);
    if (usable(occ) && usable(occBefore)) {
      const trend = Math.round((occ.value - occBefore.value) * 10) / 10;
      use('occupancy', 'Occupancy trend', occ, -trend / 6, `Occupancy ${occ.display}, ${trend >= 0 ? 'up' : 'down'} ${Math.abs(trend).toFixed(1)} pts in 3 months`);
      if (drivers.at(-1)) drivers.at(-1).fact_ids.push(occBefore.fact_id);
    } else use('occupancy', 'Occupancy trend', usable(occ) ? occBefore : occ, 0, '');
    const dq = project(p.id, 'delinquency', at, role);
    use('delinquency', 'Delinquency', dq, usable(dq) ? dq.value / 8 : 0, usable(dq) ? `${dq.display} of billed rent over 30 days late` : '');
    const opex = project(p.id, 'opex_vs_budget', at, role);
    use('budget', 'Budget variance', opex, usable(opex) ? opex.value / 15 : 0, usable(opex) ? `Operating costs ${opex.display}` : '');
    const wo = openWorkOrders(p.id, at, role);
    const urgent = wo.items.filter((w) => w.priority === 'urgent').length;
    use('workOrders', 'Open work orders', wo, wo.value / 12, `${wo.value} open work order${wo.value === 1 ? '' : 's'}${urgent ? ` (${urgent} urgent)` : ''}`);
    drivers.sort((a, b) => b.points - a.points);
    const score = Math.round(drivers.reduce((s, d) => s + d.points, 0));
    const top = drivers.filter((d) => d.points >= 3).slice(0, 2).map((d) => d.display);
    return {
      id: p.id, name: p.name, market: p.market, type: p.type, score, drivers, flags,
      reason: top.length ? top.join('; ') : 'No driver stands out.',
      asset_manager: p.assetManager, property_manager: p.propertyManager, citations: cites,
    };
  }).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).map((r, i) => ({ rank: i + 1, ...r }));
  const shown = rows.slice(0, limit);
  return { status: 'verified', rows: shown, citations: dedupe(shown.slice(0, 5).flatMap((r) => r.citations)) };
}

// ---------------------------------------------------------------------------------------------
export function listLeases({ property, withinDays, tenant = null }, at, role) {
  if (!role.labels.includes('leasing')) return { status: 'permission_restricted', reason: RESTRICTED_REASON(role, 'leasing'), rows: [], unavailable: [], citations: [] };
  const end = addDays(at.valid, withinDays);
  const rows = [];
  const unavailable = [];
  const citations = [];
  const who = tenant ? String(tenant).trim().toLowerCase() : '';
  for (const l of LEASES.filter((x) => (!property || x.property === property) && (!who || x.tenant.toLowerCase().includes(who)))) {
    const exp = project(l.id, 'lease_expiry', at, role);
    const rent = project(l.id, 'lease_rent', at, role);
    const base = { lease_id: l.id, property: propName(l.property), tenant: l.tenant, suite: l.suite, sqft: l.sqft };
    if (exp.status === 'unavailable' || exp.status === 'no_evidence') { unavailable.push({ ...base, expiry_status: exp.status, reason: exp.reason }); continue; }
    if (!who && (exp.value < at.valid || exp.value > end)) continue;
    rows.push({ ...base, expiry: exp.value, expiry_display: exp.display, expiry_status: exp.status, fact_id: exp.fact_id,
      monthly_rent: usable(rent) ? rent.display : null, days_left: Math.round(days(at.valid, exp.value)),
      ...(exp.conflicts ? { conflicts: exp.conflicts.map(({ value, source }) => ({ value, source })), policy: exp.policy } : {}) });
    citations.push(...exp.citations.slice(0, 1));
  }
  rows.sort((a, b) => a.expiry.localeCompare(b.expiry));
  return { status: 'verified', window: who ? `Leases matching “${tenant}”` : `${fmtDate(at.valid)} to ${fmtDate(end)}`, rows, unavailable, citations: dedupe(citations) };
}

// ---------------------------------------------------------------------------------------------
const STOP = new Set('a an and are as at be by can do does for from has have how i in is it its me my of on or our should the their this to was we were what when where which who why will with you your about any tell show give much many there did'.split(' '));
const stem = (w) => (w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const tokens = (s) => String(s).toLowerCase().replace(/[^a-z0-9$.]+/g, ' ').split(' ').map((w) => w.replace(/\.$/, '')).filter((w) => w && !STOP.has(w)).map(stem);

export function searchDocuments({ query, property }, at, role) {
  const nameWords = new Set(PROPERTIES.flatMap((p) => tokens(p.name)));
  const named = property || PROPERTIES.find((p) => String(query).toLowerCase().includes(p.name.toLowerCase())) || null;
  let terms = tokens(query).filter((t) => !nameWords.has(t));
  if (!terms.length) terms = tokens(query);
  const hits = [];
  const hiddenDocs = new Set();
  for (const d of DOCUMENTS) {
    if (d.known_at > at.known) continue;
    for (const passage of d.passages) {
      if (named && d.property !== named.id && !passage.includes(named.name)) continue;
      const words = new Set(tokens(`${passage} ${d.title}`));
      const score = terms.filter((t) => words.has(t)).length;
      if (!score) continue;
      if (!canSee(role, d.labels)) { hiddenDocs.add(d.id); continue; }
      hits.push({ doc_id: d.id, title: d.title, kind: d.kind, date: d.date, property: d.property ? propName(d.property) : 'Portfolio', quote: passage, score });
    }
  }
  hits.sort((a, b) => b.score - a.score || b.date.localeCompare(a.date));
  const results = hits.slice(0, 5);
  return {
    status: results.length ? 'found' : 'no_evidence', terms, property: named ? named.name : null, results,
    hidden_matches: hiddenDocs.size,
    ...(hiddenDocs.size ? { hidden_note: `${hiddenDocs.size} matching document(s) are not available to the ${role.name} role; they are counted, never named.` } : {}),
    citations: results.map((r) => ({ id: r.doc_id, title: r.title, quote: r.quote, source: r.kind })),
  };
}

export function documentsFor(property, role) {
  const docs = DOCUMENTS.filter((d) => d.property === property || (d.property === null && d.passages.some((p) => p.includes(propName(property)))));
  const visible = docs.filter((d) => canSee(role, d.labels));
  return { visible: visible.map((d) => ({ doc_id: d.id, title: d.title, kind: d.kind, date: d.date })), hidden: docs.length - visible.length };
}
