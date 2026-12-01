// Shapes of the `ui` payloads the credit-desk engine tools stream to the page (engine/src/demos/credit-desk/ui.js),
// with defensive parsers. Every figure arrives pre-formatted by the engine; the page renders it and does no math.

export type RuleStatus = 'pass' | 'fail' | 'missing' | 'n_a'
export type Tone = 'ok' | 'warn' | 'bad'
export interface Action {
  label: string
  send: string
}
export interface Rule {
  id: string
  rule: string
  text: string
  status: RuleStatus
  actual: string
  limit: string
  note: string
}
export interface Recommendation {
  decision: string
  label: string
}
export interface Metric {
  label: string
  value: string
  limit: string
  status: RuleStatus
  base: string | null
}
export interface Sizing {
  maxLoan: string
  binding: string
  within: boolean
  rows: { label: string; value: string; detail: string; binding: boolean }[]
}
export interface SensitivityRow {
  case: string
  dscr: string
  ltv: string
  debtYield: string
  ok: boolean
}
export interface IntakeUi {
  type: 'intake'
  dealId: string
  title: string
  subtitle: string
  fields: { key: string; label: string; value: string; sources: string[]; verified: boolean }[]
  missing: string[]
  helpful: string[]
  flags: string[]
  derived: string[]
}
export interface ScreenUi {
  type: 'screen'
  title: string
  policy: string
  policyNote: string
  rules: Rule[]
  recommendation: Recommendation
  counts: { pass: number; fail: number; missing: number }
}
export interface UnderwritingUi {
  type: 'underwriting'
  title: string
  scenario: string
  whatIf: boolean
  metrics: Metric[]
  lines: { label: string; value: string }[]
  sizing: Sizing
  sensitivity: SensitivityRow[]
  assumptions: string[]
  actions: Action[]
}
export interface CompsUi {
  type: 'comps'
  title: string
  note: string
  perLabel: string
  rows: {
    id: string
    name: string
    sold: string
    size: string
    price: string
    per: string
    cap: string
  }[]
  summary: string[]
  flag: string | null
}
export interface MemoUi {
  type: 'memo'
  lender: string
  memoId: string
  date: string
  title: string
  subtitle: string
  scenario: string
  recommendation: Recommendation & { rationale: string; conditions: string[] }
  summary: string
  terms: { label: string; value: string; sources: string[] }[]
  metrics: Metric[]
  sizing: Sizing
  sensitivity: SensitivityRow[]
  comps: {
    rows: { id: string; name: string; price: string; per: string; cap: string }[]
    summary: string
    flag: string | null
  } | null
  risks: { risk: string; mitigant: string }[]
  exceptions: { id: string; rule: string; status: RuleStatus; actual: string; limit: string }[]
  assumptions: string[]
  sources: { id: string; kind: string; label: string; quote: string }[]
  policy: string
  footer: string
  actions: Action[]
}
export type CreditDeskUi = IntakeUi | ScreenUi | UnderwritingUi | CompsUi | MemoUi

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const s = (v: unknown): string => (typeof v === 'string' ? v : '')
const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const list = (v: unknown): Rec[] => (Array.isArray(v) ? v.filter(isRec) : [])
const strs = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x !== '') : []
const rec = (v: unknown): Rec => (isRec(v) ? v : {})
const STATUSES: readonly RuleStatus[] = ['pass', 'fail', 'missing', 'n_a']
const status = (v: unknown): RuleStatus => STATUSES.find((x) => x === v) ?? 'n_a'

/** Approve → ok, conditional / more info → warn, any decline → bad. */
export function decisionTone(decision: string): Tone {
  if (decision === 'approve') return 'ok'
  if (decision.startsWith('decline')) return 'bad'
  return 'warn'
}

const actions = (v: unknown): Action[] =>
  list(v)
    .map((a) => ({ label: s(a.label), send: s(a.send).slice(0, 300) }))
    .filter((a) => a.label && a.send)
const metrics = (v: unknown): Metric[] =>
  list(v).map((m) => ({
    label: s(m.label),
    value: s(m.value),
    limit: s(m.limit),
    status: status(m.status),
    base: s(m.base) || null,
  }))
function sizing(v: unknown): Sizing {
  const z = rec(v)
  return {
    maxLoan: s(z.max_loan),
    binding: s(z.binding),
    within: z.within === true,
    rows: list(z.rows).map((r) => ({
      label: s(r.label),
      value: s(r.value),
      detail: s(r.detail),
      binding: r.binding === true,
    })),
  }
}
const sensitivity = (v: unknown): SensitivityRow[] =>
  list(v).map((r) => ({
    case: s(r.case),
    dscr: s(r.dscr),
    ltv: s(r.ltv),
    debtYield: s(r.debt_yield),
    ok: r.ok === true,
  }))

export function parseUi(ui: unknown): CreditDeskUi | null {
  if (!isRec(ui)) return null
  switch (ui.type) {
    case 'intake':
      return {
        type: 'intake',
        dealId: s(ui.deal_id),
        title: s(ui.title),
        subtitle: s(ui.subtitle),
        fields: list(ui.fields).map((f) => ({
          key: s(f.key),
          label: s(f.label),
          value: s(f.value),
          sources: strs(f.sources),
          verified: f.verified === true,
        })),
        missing: strs(ui.missing),
        helpful: strs(ui.helpful),
        flags: strs(ui.flags),
        derived: strs(ui.derived),
      }
    case 'screen': {
      const r = rec(ui.recommendation)
      const c = rec(ui.counts)
      return {
        type: 'screen',
        title: s(ui.title),
        policy: s(ui.policy),
        policyNote: s(ui.policy_note),
        rules: list(ui.rules).map((x) => ({
          id: s(x.id),
          rule: s(x.rule),
          text: s(x.text),
          status: status(x.status),
          actual: s(x.actual),
          limit: s(x.limit),
          note: s(x.note),
        })),
        recommendation: { decision: s(r.decision), label: s(r.label) },
        counts: { pass: n(c.pass), fail: n(c.fail), missing: n(c.missing) },
      }
    }
    case 'underwriting':
      return {
        type: 'underwriting',
        title: s(ui.title),
        scenario: s(ui.scenario),
        whatIf: ui.what_if === true,
        metrics: metrics(ui.metrics),
        lines: list(ui.lines).map((l) => ({ label: s(l.label), value: s(l.value) })),
        sizing: sizing(ui.sizing),
        sensitivity: sensitivity(ui.sensitivity),
        assumptions: strs(ui.assumptions),
        actions: actions(ui.actions),
      }
    case 'comps':
      return {
        type: 'comps',
        title: s(ui.title),
        note: s(ui.note),
        perLabel: s(ui.per_label) || 'Price / unit',
        rows: list(ui.rows).map((r) => ({
          id: s(r.id),
          name: s(r.name),
          sold: s(r.sold),
          size: s(r.size),
          price: s(r.price),
          per: s(r.per),
          cap: s(r.cap),
        })),
        summary: strs(ui.summary),
        flag: s(ui.flag) || null,
      }
    case 'memo': {
      const r = rec(ui.recommendation)
      const p = rec(ui.policy)
      const comps = isRec(ui.comps) ? ui.comps : null
      return {
        type: 'memo',
        lender: s(ui.lender),
        memoId: s(ui.memo_id),
        date: s(ui.date),
        title: s(ui.title),
        subtitle: s(ui.subtitle),
        scenario: s(ui.scenario),
        recommendation: {
          decision: s(r.decision),
          label: s(r.label),
          rationale: s(r.rationale),
          conditions: strs(r.conditions),
        },
        summary: s(ui.summary),
        terms: list(ui.terms).map((t) => ({
          label: s(t.label),
          value: s(t.value),
          sources: strs(t.sources),
        })),
        metrics: metrics(ui.metrics),
        sizing: sizing(ui.sizing),
        sensitivity: sensitivity(ui.sensitivity),
        comps: comps
          ? {
              rows: list(comps.rows).map((c) => ({
                id: s(c.id),
                name: s(c.name),
                price: s(c.price),
                per: s(c.per),
                cap: s(c.cap),
              })),
              summary: s(comps.summary),
              flag: s(comps.flag) || null,
            }
          : null,
        risks: list(ui.risks)
          .map((x) => ({ risk: s(x.risk), mitigant: s(x.mitigant) }))
          .filter((x) => x.risk),
        exceptions: list(ui.exceptions).map((x) => ({
          id: s(x.id),
          rule: s(x.rule),
          status: status(x.status),
          actual: s(x.actual),
          limit: s(x.limit),
        })),
        assumptions: strs(ui.assumptions),
        sources: list(ui.sources).map((x) => ({
          id: s(x.id),
          kind: s(x.kind),
          label: s(x.label),
          quote: s(x.quote),
        })),
        policy: [s(p.name), s(p.id)].filter(Boolean).join(' · '),
        footer: s(ui.footer),
        actions: actions(ui.actions),
      }
    }
    default:
      return null
  }
}
