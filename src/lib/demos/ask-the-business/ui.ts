// Shapes of the `ui` payloads the Ask the Business engine tools stream to the page, with defensive parsers.

export type RoleKey = 'asset_manager' | 'leasing_agent'
export const ROLES: readonly { key: RoleKey; name: string; sees: string }[] = [
  {
    key: 'asset_manager',
    name: 'Asset Manager',
    sees: 'Sees everything: leasing, operations, financials, debt and board documents.',
  },
  {
    key: 'leasing_agent',
    name: 'Leasing Agent',
    sees: 'Sees leasing and operations only. Financials, loans and board documents stay hidden.',
  },
]

/** The tag the agent reads to pick the role it passes to every tool (see the engine instructions). */
export const roleTag = (role: RoleKey): string => `[Role: ${role}]`
export const withRole = (role: RoleKey, text: string): string => `${roleTag(role)} ${text}`

export type Status =
  | 'verified'
  | 'conflicted'
  | 'stale'
  | 'unavailable'
  | 'permission_restricted'
  | 'no_evidence'
const STATUSES: readonly string[] = [
  'verified',
  'conflicted',
  'stale',
  'unavailable',
  'permission_restricted',
  'no_evidence',
]
export const STATUS_LABEL: Record<Status, string> = {
  verified: 'Verified',
  conflicted: 'Sources disagree',
  stale: 'Out of date',
  unavailable: 'Not available to your role',
  permission_restricted: 'Restricted for your role',
  no_evidence: 'No record',
}
export const statusTone = (s: Status): 'ok' | 'warn' | 'lock' | 'none' =>
  s === 'verified'
    ? 'ok'
    : s === 'conflicted' || s === 'stale'
      ? 'warn'
      : s === 'no_evidence'
        ? 'none'
        : 'lock'
export const isHidden = (s: Status): boolean => s === 'unavailable' || s === 'permission_restricted'

export interface AsOf {
  valid_at: string
  known_at: string
  notes: string[]
}
export interface UiFact {
  label: string
  metric: string
  status: Status
  display: string | null
  fact_id: string | null
  source: string | null
  valid_from: string | null
  reason: string | null
  conflicts: number
  corrected: boolean
}
export interface RiskRow {
  rank: number
  id: string
  name: string
  market: string
  type: string
  score: number
  reason: string
  asset_manager: string
  property_manager: string
  drivers: { label: string; display: string; points: number; fact_ids: string[] }[]
  flags: string[]
}
export interface RisksUi {
  kind: 'risks'
  role: string
  as_of: AsOf
  rows: RiskRow[]
}
export interface RestrictedUi {
  kind: 'restricted'
  title: string
  role: string
  reason: string
}
export interface BriefUi {
  kind: 'brief'
  role: string
  as_of: AsOf
  property: {
    id: string
    name: string
    market: string
    type: string
    size: string
    asset_manager: string
    property_manager: string
  }
  facts: UiFact[]
  work_orders: { id: string; priority: string; opened: string; summary: string }[]
  leases: { tenant: string; expiry: string; fact_id: string }[]
  lease_expiry_unavailable: number
  documents: Doc[]
  hidden_documents: number
}
export interface Doc {
  doc_id: string
  title: string
  kind: string
  date: string
}
export interface FactsUi {
  kind: 'facts'
  label: string
  role: string
  as_of: AsOf
  rows: (UiFact & { property: string })[]
}
export interface TimelinePoint {
  valid_from: string
  status: Status
  display: string | null
  value: number | null
  fact_id: string | null
  known_at: string | null
  source: string | null
  reason: string | null
  corrected_from: { display: string; known_at: string; fact_id: string }[]
  conflicts: { display: string; source: string; fact_id: string }[]
}
export interface TimelineUi {
  kind: 'timeline'
  property: string
  label: string
  role: string
  numeric: boolean
  points: TimelinePoint[]
}
export interface LeaseRow {
  lease_id: string
  property: string
  tenant: string
  suite: string
  expiry_display: string | null
  expiry_status: Status
  fact_id: string | null
  monthly_rent: string | null
  days_left: number | null
  reason: string | null
}
export interface LeasesUi {
  kind: 'leases'
  role: string
  as_of: AsOf
  window: string | null
  rows: LeaseRow[]
  unavailable: LeaseRow[]
}
export interface DocumentsUi {
  kind: 'documents'
  role: string
  query: string
  results: (Doc & { property: string; quote: string })[]
  hidden_matches: number
}
export type AskUi = RisksUi | RestrictedUi | BriefUi | FactsUi | TimelineUi | LeasesUi | DocumentsUi

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const s = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : ''
const ns = (v: unknown): string | null => (typeof v === 'string' && v ? v : null)
const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const nn = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const list = (v: unknown): Rec[] => (Array.isArray(v) ? v.filter(isRec) : [])
const strs = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
const status = (v: unknown): Status =>
  typeof v === 'string' && STATUSES.includes(v) ? (v as Status) : 'no_evidence'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** 2026-10-31 → 31 Oct 2026; anything else is returned unchanged. */
export function fmtDate(d: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d)
  if (!m) return d
  const month = MONTHS[Number(m[2]) - 1]
  return month ? `${Number(m[3])} ${month} ${m[1]}` : d
}

function asOf(v: unknown): AsOf {
  const r = isRec(v) ? v : {}
  return { valid_at: s(r.valid_at), known_at: s(r.known_at), notes: strs(r.notes) }
}
function fact(r: Rec): UiFact {
  return {
    label: s(r.label),
    metric: s(r.metric),
    status: status(r.status),
    display: ns(r.display),
    fact_id: ns(r.fact_id),
    source: ns(r.source),
    valid_from: ns(r.valid_from),
    reason: ns(r.reason),
    conflicts: n(r.conflicts),
    corrected: r.corrected === true,
  }
}
const doc = (r: Rec): Doc => ({
  doc_id: s(r.doc_id),
  title: s(r.title),
  kind: s(r.kind),
  date: s(r.date),
})
const lease = (r: Rec): LeaseRow => ({
  lease_id: s(r.lease_id),
  property: s(r.property),
  tenant: s(r.tenant),
  suite: s(r.suite),
  expiry_display: ns(r.expiry_display),
  expiry_status: status(r.expiry_status),
  fact_id: ns(r.fact_id),
  monthly_rent: ns(r.monthly_rent),
  days_left: nn(r.days_left),
  reason: ns(r.reason),
})

/** Validates a tool `ui` payload; returns null for anything unknown so the card is simply skipped. */
export function parseUi(v: unknown): AskUi | null {
  if (!isRec(v)) return null
  const role = s(v.role)
  switch (v.kind) {
    case 'restricted':
      return { kind: 'restricted', title: s(v.title), role, reason: s(v.reason) }
    case 'risks':
      return {
        kind: 'risks',
        role,
        as_of: asOf(v.as_of),
        rows: list(v.rows).map((r) => ({
          rank: n(r.rank),
          id: s(r.id),
          name: s(r.name),
          market: s(r.market),
          type: s(r.type),
          score: n(r.score),
          reason: s(r.reason),
          asset_manager: s(r.asset_manager),
          property_manager: s(r.property_manager),
          drivers: list(r.drivers).map((d) => ({
            label: s(d.label),
            display: s(d.display),
            points: n(d.points),
            fact_ids: strs(d.fact_ids),
          })),
          flags: strs(r.flags),
        })),
      }
    case 'brief': {
      const p = isRec(v.property) ? v.property : {}
      return {
        kind: 'brief',
        role,
        as_of: asOf(v.as_of),
        property: {
          id: s(p.id),
          name: s(p.name),
          market: s(p.market),
          type: s(p.type),
          size: s(p.size),
          asset_manager: s(p.asset_manager),
          property_manager: s(p.property_manager),
        },
        facts: list(v.facts).map(fact),
        work_orders: list(v.work_orders).map((w) => ({
          id: s(w.id),
          priority: s(w.priority),
          opened: s(w.opened),
          summary: s(w.summary),
        })),
        leases: list(v.leases).map((l) => ({
          tenant: s(l.tenant),
          expiry: s(l.expiry),
          fact_id: s(l.fact_id),
        })),
        lease_expiry_unavailable: n(v.lease_expiry_unavailable),
        documents: list(v.documents).map(doc),
        hidden_documents: n(v.hidden_documents),
      }
    }
    case 'facts':
      return {
        kind: 'facts',
        label: s(v.label),
        role,
        as_of: asOf(v.as_of),
        rows: list(v.rows).map((r) => ({ ...fact(r), property: s(r.property) })),
      }
    case 'timeline':
      return {
        kind: 'timeline',
        property: s(v.property),
        label: s(v.label),
        role,
        numeric: v.numeric === true,
        points: list(v.points).map((p) => ({
          valid_from: s(p.valid_from),
          status: status(p.status),
          display: ns(p.display),
          value: nn(p.value),
          fact_id: ns(p.fact_id),
          known_at: ns(p.known_at),
          source: ns(p.source),
          reason: ns(p.reason),
          corrected_from: list(p.corrected_from).map((c) => ({
            display: s(c.display),
            known_at: s(c.known_at),
            fact_id: s(c.fact_id),
          })),
          conflicts: list(p.conflicts).map((c) => ({
            display: s(c.display),
            source: s(c.source),
            fact_id: s(c.fact_id),
          })),
        })),
      }
    case 'leases':
      return {
        kind: 'leases',
        role,
        as_of: asOf(v.as_of),
        window: ns(v.window),
        rows: list(v.rows).map(lease),
        unavailable: list(v.unavailable).map(lease),
      }
    case 'documents':
      return {
        kind: 'documents',
        role,
        query: s(v.query),
        results: list(v.results).map((r) => ({
          ...doc(r),
          property: s(r.property),
          quote: s(r.quote),
        })),
        hidden_matches: n(v.hidden_matches),
      }
    default:
      return null
  }
}

/** Bar widths (0–100) for a numeric timeline, scaled between its min and max so changes show. */
export function barWidths(values: readonly (number | null)[]): (number | null)[] {
  const nums = values.filter((x): x is number => x !== null)
  if (nums.length === 0) return values.map(() => null)
  const lo = Math.min(...nums)
  const hi = Math.max(...nums)
  return values.map((x) =>
    x === null ? null : hi === lo ? 100 : Math.round(30 + ((x - lo) / (hi - lo)) * 70)
  )
}
