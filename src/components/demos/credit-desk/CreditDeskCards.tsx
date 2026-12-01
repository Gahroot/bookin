import { Fragment, type ReactNode } from 'react'
import {
  decisionTone,
  parseUi,
  type Action,
  type CompsUi,
  type IntakeUi,
  type MemoUi,
  type Metric,
  type RuleStatus,
  type ScreenUi,
  type SensitivityRow,
  type Sizing,
  type UnderwritingUi,
} from '@/lib/demos/credit-desk/ui'
import styles from './credit-desk.module.css'

const STATUS_TEXT: Record<RuleStatus, string> = {
  pass: 'Pass',
  fail: 'Fail',
  missing: 'Missing',
  n_a: 'n/a',
}

function Status({ status }: { status: RuleStatus }) {
  return (
    <span className={styles.status} data-status={status}>
      {STATUS_TEXT[status]}
    </span>
  )
}

function Refs({ ids }: { ids: readonly string[] }) {
  if (ids.length === 0) return null
  return (
    <span className={styles.refs}>
      {[...new Set(ids)].map((id) => (
        <span key={id} className={styles.ref} title={`Source ${id} (see Sources)`}>
          {id}
        </span>
      ))}
    </span>
  )
}

// Bracketed source ids the model writes into memo prose ("[E7]", "[C1, P9]") become the same small chips
// as the Refs next to figures, instead of raw brackets.
const CITE = /\s*\[([A-Z]{1,3}\d{1,3}(?:\s*[,;]\s*[A-Z]{1,3}\d{1,3})*)\]/g

function Cited({ text }: { text: string }) {
  const out: ReactNode[] = []
  let last = 0
  let ids: string[] = []
  const flush = (key: number) => {
    if (ids.length > 0) out.push(<Refs key={`r${String(key)}`} ids={ids} />)
    ids = []
  }
  for (const m of text.matchAll(CITE)) {
    const between = text.slice(last, m.index)
    if (between.trim() !== '') {
      flush(m.index)
      out.push(<Fragment key={`t${String(m.index)}`}>{between}</Fragment>)
    }
    ids.push(...(m[1] ?? '').split(/\s*[,;]\s*/))
    last = m.index + m[0].length
  }
  flush(text.length)
  if (last < text.length) out.push(<Fragment key="end">{text.slice(last)}</Fragment>)
  return <>{out}</>
}

function Actions({ actions }: { actions: readonly Action[] }) {
  if (actions.length === 0) return null
  return (
    <div className={styles.actions}>
      {actions.map((a) => (
        <button key={a.send} type="button" className={styles.action} data-live-send={a.send}>
          {a.label}
        </button>
      ))}
    </div>
  )
}

function MetricTable({ rows, compare }: { rows: readonly Metric[]; compare?: boolean }) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Metric</th>
            {compare && <th scope="col">As requested</th>}
            <th scope="col">{compare ? 'What-if' : 'Actual'}</th>
            <th scope="col">Policy</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.label}>
              <th scope="row">{m.label}</th>
              {compare && <td className={styles.num}>{m.base ?? '—'}</td>}
              <td className={styles.num}>{m.value}</td>
              <td className={styles.num}>{m.limit}</td>
              <td>{m.status === 'n_a' ? '—' : <Status status={m.status} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function SizingBlock({ sizing }: { sizing: Sizing }) {
  return (
    <div className={styles.sizing}>
      <p className={styles.sizingHead}>
        Max loan under policy <strong>{sizing.maxLoan}</strong>
        {sizing.binding && <> · limited by {sizing.binding}</>}
        <span className={styles.pill} data-tone={sizing.within ? 'ok' : 'bad'}>
          {sizing.within ? 'Request fits' : 'Request too large'}
        </span>
      </p>
      <ul className={styles.sizingRows}>
        {sizing.rows.map((r) => (
          <li key={r.label} data-binding={r.binding}>
            <span>{r.label}</span>
            <span className={styles.num}>{r.value}</span>
            <span className={styles.detail}>{r.detail}</span>
          </li>
        ))}
      </ul>
      <p className={styles.fine}>
        The max loan is the lowest of these limits, rounded down to the nearest $1,000.
      </p>
    </div>
  )
}

function Sensitivity({ rows }: { rows: readonly SensitivityRow[] }) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Stress case</th>
            <th scope="col">DSCR</th>
            <th scope="col">LTV</th>
            <th scope="col">Debt yield</th>
            <th scope="col">Within policy</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.case}>
              <th scope="row">{r.case}</th>
              <td className={styles.num}>{r.dscr}</td>
              <td className={styles.num}>{r.ltv}</td>
              <td className={styles.num}>{r.debtYield}</td>
              <td>
                <Status status={r.ok ? 'pass' : 'fail'} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function IntakeCard({ ui }: { ui: IntakeUi }) {
  const warnings = [
    ...ui.missing.map((m) => `Missing, needed to underwrite: ${m}`),
    ...ui.flags,
    ...ui.helpful.map((m) => `Not in the email (nice to have): ${m}`),
  ]
  return (
    <div className={styles.card} data-card="intake">
      <div className={styles.head}>
        <p className={styles.kicker}>Deal extracted from the email</p>
        <span className={styles.dealId}>{ui.dealId}</span>
      </div>
      <div>
        <p className={styles.title}>{ui.title}</p>
        <p className={styles.subtitle}>{ui.subtitle}</p>
      </div>
      <dl className={styles.fields}>
        {ui.fields.map((f) => (
          <div key={f.key} data-verified={f.verified}>
            <dt>{f.label}</dt>
            <dd>
              {f.value}
              {f.verified ? (
                <Refs ids={f.sources} />
              ) : (
                <span className={styles.unverified} title="No exact quote found in the email">
                  {' '}
                  unverified
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {ui.derived.length > 0 && (
        <ul className={styles.notes}>
          {ui.derived.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      {warnings.length > 0 && (
        <ul className={styles.flags}>
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ScreenCard({ ui }: { ui: ScreenUi }) {
  return (
    <div className={styles.card} data-card="screen">
      <div className={styles.head}>
        <p className={styles.kicker}>Credit box screen</p>
        <span className={styles.pill} data-tone={decisionTone(ui.recommendation.decision)}>
          {ui.recommendation.label}
        </span>
      </div>
      <p className={styles.subtitle}>
        {ui.counts.pass} pass · {ui.counts.fail} fail
        {ui.counts.missing > 0 ? ` · ${String(ui.counts.missing)} missing` : ''} · {ui.policy}
      </p>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Rule</th>
              <th scope="col">Deal</th>
              <th scope="col">Limit</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {ui.rules.map((r) => (
              <tr key={r.id} data-status={r.status} title={r.text}>
                <th scope="row">
                  <span className={styles.ruleId}>{r.id}</span> {r.rule}
                </th>
                <td>{r.actual || r.note || '—'}</td>
                <td>{r.limit || '—'}</td>
                <td>
                  <Status status={r.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.fine}>{ui.policyNote}</p>
    </div>
  )
}

function UnderwritingCard({ ui }: { ui: UnderwritingUi }) {
  return (
    <div className={styles.card} data-card="underwriting">
      <div className={styles.head}>
        <p className={styles.kicker}>Underwriting{ui.whatIf ? ' · what-if' : ''}</p>
        <span className={styles.pill}>{ui.scenario}</span>
      </div>
      <MetricTable rows={ui.metrics} compare={ui.whatIf} />
      <dl className={styles.lines}>
        {ui.lines.map((l) => (
          <div key={l.label}>
            <dt>{l.label}</dt>
            <dd className={styles.num}>{l.value}</dd>
          </div>
        ))}
      </dl>
      <SizingBlock sizing={ui.sizing} />
      <details className={styles.more}>
        <summary>Sensitivity table</summary>
        <Sensitivity rows={ui.sensitivity} />
      </details>
      {ui.assumptions.length > 0 && <p className={styles.fine}>{ui.assumptions.join(' · ')}</p>}
      <Actions actions={ui.actions} />
    </div>
  )
}

function CompsCard({ ui }: { ui: CompsUi }) {
  return (
    <div className={styles.card} data-card="comps">
      <div className={styles.head}>
        <p className={styles.kicker}>Sale comps</p>
        <span className={styles.pill}>Synthetic</span>
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Comp</th>
              <th scope="col">Sold</th>
              <th scope="col">Price</th>
              <th scope="col">{ui.perLabel}</th>
              <th scope="col">Cap rate</th>
            </tr>
          </thead>
          <tbody>
            {ui.rows.map((r) => (
              <tr key={r.id}>
                <th scope="row">
                  <span className={styles.ruleId}>{r.id}</span> {r.name}
                  <span className={styles.detail}> {r.size}</span>
                </th>
                <td>{r.sold}</td>
                <td className={styles.num}>{r.price}</td>
                <td className={styles.num}>{r.per}</td>
                <td className={styles.num}>{r.cap}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className={styles.notes}>
        {ui.summary.map((x) => (
          <li key={x}>
            <Cited text={x} />
          </li>
        ))}
      </ul>
      {ui.flag && <p className={styles.flag}>{ui.flag}</p>}
      <p className={styles.fine}>{ui.note}</p>
    </div>
  )
}

function MemoDoc({ ui }: { ui: MemoUi }) {
  const tone = decisionTone(ui.recommendation.decision)
  return (
    <article className={styles.memo} data-card="memo" aria-label={`Credit memo: ${ui.title}`}>
      <header className={styles.memoHead}>
        <p className={styles.memoLender}>{ui.lender} · Credit memo</p>
        <h3 className={styles.memoTitle}>{ui.title}</h3>
        <p className={styles.subtitle}>{ui.subtitle}</p>
        <p className={styles.memoMeta}>
          {ui.memoId} · {ui.date} · {ui.scenario}
        </p>
      </header>

      <section className={styles.decision} data-tone={tone}>
        <p className={styles.decisionLabel}>Recommendation: {ui.recommendation.label}</p>
        <p>
          <Cited text={ui.recommendation.rationale} />
        </p>
        {ui.recommendation.conditions.length > 0 && (
          <>
            <p className={styles.memoSub}>Conditions and next steps</p>
            <ol>
              {ui.recommendation.conditions.map((c) => (
                <li key={c}>
                  <Cited text={c} />
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      <section>
        <h4 className={styles.memoH}>Summary</h4>
        <p>
          <Cited text={ui.summary} />
        </p>
      </section>

      <section>
        <h4 className={styles.memoH}>Terms</h4>
        <dl className={styles.terms}>
          {ui.terms.map((t) => (
            <div key={t.label}>
              <dt>{t.label}</dt>
              <dd>
                {t.value}
                <Refs ids={t.sources} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h4 className={styles.memoH}>Metrics</h4>
        <MetricTable rows={ui.metrics} />
        <SizingBlock sizing={ui.sizing} />
      </section>

      <section>
        <h4 className={styles.memoH}>Sensitivity</h4>
        <Sensitivity rows={ui.sensitivity} />
      </section>

      {ui.comps && (
        <section>
          <h4 className={styles.memoH}>Comps</h4>
          <ul className={styles.notes}>
            {ui.comps.rows.map((c) => (
              <li key={c.id}>
                <span className={styles.ruleId}>{c.id}</span> {c.name}: {c.price} · {c.per} ·{' '}
                {c.cap} cap
              </li>
            ))}
          </ul>
          <p>
            <Cited text={ui.comps.summary} />
          </p>
          {ui.comps.flag && <p className={styles.flag}>{ui.comps.flag}</p>}
        </section>
      )}

      {ui.risks.length > 0 && (
        <section>
          <h4 className={styles.memoH}>Risks and mitigants</h4>
          <ul className={styles.risks}>
            {ui.risks.map((r) => (
              <li key={r.risk}>
                <p>
                  <Cited text={r.risk} />
                </p>
                <p className={styles.mitigant}>
                  Mitigant: <Cited text={r.mitigant} />
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h4 className={styles.memoH}>Policy exceptions</h4>
        {ui.exceptions.length === 0 ? (
          <p>None. Every rule in the illustrative credit box passes.</p>
        ) : (
          <ul className={styles.notes}>
            {ui.exceptions.map((x) => (
              <li key={x.id}>
                <span className={styles.ruleId}>{x.id}</span> {x.rule}: {x.actual || 'not stated'}{' '}
                vs {x.limit || '—'} <Status status={x.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {ui.sources.length > 0 && (
        <details className={styles.more}>
          <summary>Sources ({ui.sources.length})</summary>
          <ul className={styles.sources}>
            {ui.sources.map((x) => (
              <li key={x.id}>
                <span className={styles.ruleId}>{x.id}</span> {x.label}
                {x.quote && <q>{x.quote}</q>}
              </li>
            ))}
          </ul>
        </details>
      )}

      <footer className={styles.memoFoot}>
        {ui.assumptions.length > 0 && <p>Assumptions: {ui.assumptions.join(' · ')}</p>}
        <p>{ui.policy}</p>
        <p>{ui.footer}</p>
      </footer>
      <Actions actions={ui.actions} />
    </article>
  )
}

export function CreditDeskCard({ ui }: { ui: unknown }) {
  const parsed = parseUi(ui)
  if (!parsed) return null
  switch (parsed.type) {
    case 'intake':
      return <IntakeCard ui={parsed} />
    case 'screen':
      return <ScreenCard ui={parsed} />
    case 'underwriting':
      return <UnderwritingCard ui={parsed} />
    case 'comps':
      return <CompsCard ui={parsed} />
    case 'memo':
      return <MemoDoc ui={parsed} />
  }
}
