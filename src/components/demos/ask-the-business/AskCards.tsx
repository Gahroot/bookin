import {
  barWidths,
  fmtDate,
  isHidden,
  parseUi,
  STATUS_LABEL,
  statusTone,
  type AsOf,
  type BriefUi,
  type DocumentsUi,
  type FactsUi,
  type LeasesUi,
  type RestrictedUi,
  type RisksUi,
  type Status,
  type TimelineUi,
  type UiFact,
} from '@/lib/demos/ask-the-business/ui'
import styles from './ask-the-business.module.css'

function Pill({ status }: { status: Status }) {
  return (
    <span className={styles.pill} data-tone={statusTone(status)}>
      {STATUS_LABEL[status]}
    </span>
  )
}

function Cite({ id }: { id: string | null }) {
  return id ? (
    <span className={styles.cite} title={`Record ${id}`}>
      {id}
    </span>
  ) : null
}

function AsOfLine({ at, role }: { at: AsOf; role: string }) {
  const same = at.valid_at === at.known_at
  return (
    <p className={styles.asOf}>
      {role} view ·{' '}
      {same
        ? `as of ${fmtDate(at.valid_at)}`
        : `true on ${fmtDate(at.valid_at)}, as recorded by ${fmtDate(at.known_at)}`}
      {at.notes.map((note) => (
        <span key={note}> · {note}</span>
      ))}
    </p>
  )
}

function Head({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className={styles.head}>
      <p className={styles.kicker}>{kicker}</p>
      <p className={styles.title}>{title}</p>
    </div>
  )
}

function FactValue({ f }: { f: UiFact }) {
  if (isHidden(f.status) || f.status === 'no_evidence' || !f.display)
    return (
      <span className={styles.hidden}>
        {isHidden(f.status) ? '🔒 Hidden' : 'No record'}
        {f.reason && <span className={styles.reason}>{f.reason}</span>}
      </span>
    )
  return (
    <span className={styles.value}>
      {f.display}
      {f.valid_from && <span className={styles.meta}> · from {fmtDate(f.valid_from)}</span>}
      {f.source && <span className={styles.meta}> · {f.source}</span>}
      {f.conflicts > 0 && (
        <span className={styles.meta}>
          {' '}
          ·{' '}
          {f.conflicts === 1 ? '1 other source disagrees' : `${f.conflicts} other sources disagree`}
        </span>
      )}
      {f.corrected && <span className={styles.meta}> · corrected</span>}
      {f.reason && <span className={styles.reason}>{f.reason}</span>}
    </span>
  )
}

function RisksCard({ ui }: { ui: RisksUi }) {
  return (
    <div className={styles.card} data-card="risks">
      <Head kicker="Portfolio risk" title={`Top ${ui.rows.length} assets to watch`} />
      <AsOfLine at={ui.as_of} role={ui.role} />
      <ol className={styles.risks}>
        {ui.rows.map((r) => (
          <li key={r.id}>
            <span className={styles.rank}>{r.rank}</span>
            <div className={styles.riskBody}>
              <p className={styles.riskName}>
                {r.name}{' '}
                <span className={styles.meta}>
                  {r.market} · {r.type}
                </span>
              </p>
              <p className={styles.reasonText}>{r.reason}</p>
              <p className={styles.meta}>
                Asset manager {r.asset_manager} · Property manager {r.property_manager}
              </p>
              <p className={styles.cites}>
                <span className={styles.citesLabel}>Sources</span>
                {[...new Set(r.drivers.filter((d) => d.points >= 3).flatMap((d) => d.fact_ids))]
                  .slice(0, 3)
                  .map((id) => (
                    <Cite key={id} id={id} />
                  ))}
              </p>
              {r.flags.length > 0 && <p className={styles.reason}>{r.flags.join(' · ')}</p>}
            </div>
            <span className={styles.score} aria-label={`Risk score ${r.score}`}>
              {r.score}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function BriefCard({ ui }: { ui: BriefUi }) {
  const p = ui.property
  return (
    <div className={styles.card} data-card="brief">
      <Head kicker="Property brief" title={p.name} />
      <p className={styles.meta}>
        {p.market} · {p.type} · {p.size}
      </p>
      <p className={styles.meta}>
        Asset manager {p.asset_manager} · Property manager {p.property_manager}
      </p>
      <AsOfLine at={ui.as_of} role={ui.role} />
      <dl className={styles.facts}>
        {ui.facts.map((f) => (
          <div key={f.metric} data-status={f.status}>
            <dt>
              {f.label} <Cite id={f.fact_id} />
            </dt>
            <dd>
              <FactValue f={f} />
            </dd>
          </div>
        ))}
      </dl>
      {ui.work_orders.length > 0 && (
        <>
          <p className={styles.sub}>Open work orders</p>
          <ul className={styles.plain}>
            {ui.work_orders.map((w) => (
              <li key={w.id}>
                <Cite id={w.id} /> {w.priority} · {w.summary}
              </li>
            ))}
          </ul>
        </>
      )}
      {(ui.leases.length > 0 || ui.lease_expiry_unavailable > 0) && (
        <>
          <p className={styles.sub}>Leases expiring within a year</p>
          <ul className={styles.plain}>
            {ui.leases.map((l) => (
              <li key={l.fact_id || l.tenant}>
                {l.tenant} · {l.expiry} <Cite id={l.fact_id} />
              </li>
            ))}
            {ui.lease_expiry_unavailable > 0 && (
              <li className={styles.hidden}>
                🔒 {ui.lease_expiry_unavailable} lease expiry date
                {ui.lease_expiry_unavailable === 1 ? ' is' : 's are'} not available to your role
              </li>
            )}
          </ul>
        </>
      )}
      <DocList docs={ui.documents} hidden={ui.hidden_documents} />
    </div>
  )
}

function DocList({ docs, hidden }: { docs: BriefUi['documents']; hidden: number }) {
  if (docs.length === 0 && hidden === 0) return null
  return (
    <>
      <p className={styles.sub}>Documents on file</p>
      <ul className={styles.plain}>
        {docs.map((d) => (
          <li key={d.doc_id}>
            <Cite id={d.doc_id} /> {d.title} · {fmtDate(d.date)}
          </li>
        ))}
        {hidden > 0 && (
          <li className={styles.hidden}>
            🔒 {hidden} more document{hidden === 1 ? '' : 's'} your role can’t open
          </li>
        )}
      </ul>
    </>
  )
}

function FactsCard({ ui }: { ui: FactsUi }) {
  return (
    <div className={styles.card} data-card="facts">
      <Head kicker="Fact lookup" title={ui.label} />
      <AsOfLine at={ui.as_of} role={ui.role} />
      <ul className={styles.rows}>
        {ui.rows.map((r) => (
          <li key={r.property} data-status={r.status}>
            <div className={styles.rowHead}>
              <strong>{r.property}</strong>
              <Pill status={r.status} />
            </div>
            <FactValue f={r} />
            <Cite id={r.fact_id} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function TimelineCard({ ui }: { ui: TimelineUi }) {
  const widths = ui.numeric ? barWidths(ui.points.map((p) => p.value)) : []
  return (
    <div className={styles.card} data-card="timeline">
      <Head kicker="History and corrections" title={`${ui.property} · ${ui.label}`} />
      <p className={styles.asOf}>
        {ui.role} view · each value with the date it became true and the date it was recorded
      </p>
      <ol className={styles.timeline}>
        {ui.points.map((p, i) => {
          const w = widths[i]
          return (
            <li key={`${p.valid_from}-${p.fact_id ?? i}`} data-status={p.status}>
              <span className={styles.when}>{p.valid_from}</span>
              <div className={styles.point}>
                {typeof w === 'number' && (
                  <span className={styles.bar} style={{ width: `${w}%` }} aria-hidden="true" />
                )}
                <p className={styles.pointValue}>
                  {isHidden(p.status) ? '🔒 Hidden for your role' : (p.display ?? 'No record')}{' '}
                  <Cite id={p.fact_id} />
                  {p.status !== 'verified' && <Pill status={p.status} />}
                </p>
                <p className={styles.meta}>
                  {p.known_at && `Recorded ${p.known_at}`}
                  {p.source && ` · ${p.source}`}
                </p>
                {p.corrected_from.map((c) => (
                  <p key={c.fact_id} className={styles.correction}>
                    Corrected: first reported as <s>{c.display}</s> on {c.known_at}{' '}
                    <Cite id={c.fact_id} />
                  </p>
                ))}
                {p.conflicts.map((c) => (
                  <p key={c.fact_id} className={styles.reason}>
                    {c.source} says {c.display} (lower authority) <Cite id={c.fact_id} />
                  </p>
                ))}
                {p.reason && <p className={styles.reason}>{p.reason}</p>}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function LeasesCard({ ui }: { ui: LeasesUi }) {
  return (
    <div className={styles.card} data-card="leases">
      <Head kicker="Lease expiries" title={ui.window ?? 'Leases'} />
      <AsOfLine at={ui.as_of} role={ui.role} />
      {ui.rows.length === 0 && ui.unavailable.length === 0 && (
        <p className={styles.meta}>No leases expire in this window.</p>
      )}
      <ul className={styles.rows}>
        {ui.rows.map((l) => (
          <li key={l.lease_id}>
            <div className={styles.rowHead}>
              <strong>
                {l.tenant} <span className={styles.meta}>{l.property}</span>
              </strong>
              <Pill status={l.expiry_status} />
            </div>
            <span className={styles.value}>
              Expires {l.expiry_display}
              {l.days_left !== null && <span className={styles.meta}> · {l.days_left} days</span>}
              {l.monthly_rent && <span className={styles.meta}> · {l.monthly_rent}/mo</span>}
            </span>
            <Cite id={l.fact_id} />
          </li>
        ))}
        {ui.unavailable.map((l) => (
          <li key={l.lease_id} data-status={l.expiry_status}>
            <div className={styles.rowHead}>
              <strong>
                {l.tenant} <span className={styles.meta}>{l.property}</span>
              </strong>
              <Pill status={l.expiry_status} />
            </div>
            <span className={styles.hidden}>
              {l.expiry_status === 'no_evidence' ? 'No expiry on record' : '🔒 Expiry hidden'}
              {l.reason && <span className={styles.reason}>{l.reason}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

type DocResult = DocumentsUi['results'][number]

/** One entry per document, its matching passages together, in first-hit order. */
function groupByDoc(results: DocumentsUi['results']): [DocResult, string[]][] {
  const groups = new Map<string, [DocResult, string[]]>()
  for (const r of results) {
    const g = groups.get(r.doc_id)
    if (g) g[1].push(r.quote)
    else groups.set(r.doc_id, [r, [r.quote]])
  }
  return [...groups.values()]
}

function DocumentsCard({ ui }: { ui: DocumentsUi }) {
  return (
    <div className={styles.card} data-card="documents">
      <Head kicker="Document search" title={`“${ui.query}”`} />
      <p className={styles.asOf}>{ui.role} view</p>
      {ui.results.length === 0 && (
        <p className={styles.meta}>No document your role can open matches this.</p>
      )}
      <ul className={styles.rows}>
        {groupByDoc(ui.results).map(([d, quotes]) => (
          <li key={d.doc_id}>
            <div className={styles.rowHead}>
              <strong>{d.title}</strong>
              <Cite id={d.doc_id} />
            </div>
            <p className={styles.meta}>
              {d.property} · {d.kind} · {fmtDate(d.date)}
            </p>
            <ul className={styles.docQuotes}>
              {quotes.map((q) => (
                <li key={q}>
                  <blockquote className={styles.quote}>{q}</blockquote>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {ui.hidden_matches > 0 && (
        <p className={styles.hidden}>
          🔒 {ui.hidden_matches} more matching document{ui.hidden_matches === 1 ? '' : 's'} not
          available to the {ui.role} role. Counted, never named.
        </p>
      )}
    </div>
  )
}

function RestrictedCard({ ui }: { ui: RestrictedUi }) {
  return (
    <div className={styles.card} data-card="restricted">
      <div className={styles.head}>
        <p className={styles.kicker}>{ui.title}</p>
        <Pill status="permission_restricted" />
      </div>
      <p className={styles.lockTitle}>🔒 Restricted for the {ui.role} role</p>
      <p className={styles.reasonText}>{ui.reason}</p>
      <p className={styles.meta}>
        Nothing is estimated or swapped in. Switch role above to see the difference.
      </p>
    </div>
  )
}

export function AskCard({ ui }: { ui: unknown }) {
  const u = parseUi(ui)
  if (!u) return null
  switch (u.kind) {
    case 'risks':
      return <RisksCard ui={u} />
    case 'brief':
      return <BriefCard ui={u} />
    case 'facts':
      return <FactsCard ui={u} />
    case 'timeline':
      return <TimelineCard ui={u} />
    case 'leases':
      return <LeasesCard ui={u} />
    case 'documents':
      return <DocumentsCard ui={u} />
    case 'restricted':
      return <RestrictedCard ui={u} />
  }
}
