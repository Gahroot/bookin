import {
  parseUi,
  type AppointmentUi,
  type HandoffUi,
  type ListingsUi,
  type SlotsUi,
} from '@/lib/demos/voice-receptionist/ui'
import styles from './voice-receptionist.module.css'

const bath = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

function Listings({ ui }: { ui: ListingsUi }) {
  return (
    <div className={styles.card} data-card="listings">
      <p className={styles.kicker}>{ui.exact ? 'Listings' : 'Closest listings'}</p>
      <ul className={styles.listings}>
        {ui.listings.map((l) => (
          <li key={l.id || l.address} className={styles.listing}>
            <div className={styles.listingTop}>
              <p className={styles.price}>{l.priceText}</p>
              <span className={styles.pill} data-tone={l.status === 'Active' ? 'ok' : 'warn'}>
                {l.status.split(',')[0]}
              </span>
            </div>
            <p className={styles.address}>{l.address}</p>
            <p className={styles.meta}>
              {l.area} · {l.beds} bd · {bath(l.baths)} ba · {l.sqft.toLocaleString('en-US')} sq ft ·{' '}
              {l.type}
            </p>
            <p className={styles.meta}>Listing agent: {l.agent}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Slots({ ui, interactive }: { ui: SlotsUi; interactive: boolean }) {
  return (
    <div className={styles.card} data-card="slots">
      <p className={styles.kicker}>Open times · {ui.purpose}</p>
      <p className={styles.meta}>
        {ui.minutes} min with {ui.agent}
        {ui.address ? ` · ${ui.address}` : ''}
      </p>
      {ui.note && <p className={styles.meta}>{ui.note}</p>}
      <div className={styles.slots}>
        {ui.slots.map((s) =>
          interactive ? (
            <button
              key={s.slotId}
              type="button"
              className={styles.slot}
              data-live-send={`Book ${s.day} at ${s.time}, please.`}
            >
              {s.day} · {s.time}
            </button>
          ) : (
            <span key={s.slotId} className={styles.slot}>
              {s.day} · {s.time}
            </span>
          )
        )}
      </div>
    </div>
  )
}

function Appointment({ ui }: { ui: AppointmentUi }) {
  return (
    <div className={styles.card} data-card="appointment">
      <div className={styles.listingTop}>
        <p className={styles.kicker}>Booked (simulated)</p>
        <span className={styles.pill} data-tone="ok">
          {ui.confirmation}
        </span>
      </div>
      <p className={styles.address}>
        {ui.purpose}: {ui.day} at {ui.time}
      </p>
      <p className={styles.meta}>
        With {ui.agent}
        {ui.place ? ` · ${ui.place}` : ''}
        {ui.callerName ? ` · for ${ui.callerName}` : ''}
      </p>
      <p className={styles.fine}>{ui.note}</p>
    </div>
  )
}

export function HandoffCard({ ui }: { ui: HandoffUi }) {
  const rows: [string, string | null][] = [
    ['Caller', ui.caller],
    ['Looking to', ui.intentLabel],
    ['Area', ui.area],
    ['Budget', ui.budget],
    ['Timeline', ui.timelineLabel],
    ['Financing', ui.preApprovalLabel],
  ]
  return (
    <div className={styles.card} data-card="handoff" data-urgency={ui.urgency.level}>
      <div className={styles.listingTop}>
        <p className={styles.kicker}>Agent handoff · {ui.ref}</p>
        <span
          className={styles.pill}
          data-tone={
            ui.urgency.level === 'high' ? 'hot' : ui.urgency.level === 'medium' ? 'warn' : undefined
          }
        >
          {ui.urgency.label}
        </span>
      </div>
      <p className={styles.handoffTo}>
        To <strong>{ui.agent.name}</strong>
        {ui.agent.role ? <span className={styles.meta}> · {ui.agent.role}</span> : null}
      </p>
      <p>{ui.summary}</p>
      <dl className={styles.facts}>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v ? v.charAt(0).toUpperCase() + v.slice(1) : 'Not shared'}</dd>
          </div>
        ))}
      </dl>
      {ui.listings.length > 0 && (
        <p className={styles.meta}>
          Homes discussed: {ui.listings.map((l) => `${l.address} (${l.priceText})`).join(', ')}
        </p>
      )}
      {ui.appointment && (
        <p className={styles.meta}>
          Booked: {ui.appointment.purpose}, {ui.appointment.day} at {ui.appointment.time} with{' '}
          {ui.appointment.agent} ({ui.appointment.confirmation})
        </p>
      )}
      <p className={styles.next}>
        <strong>Next step:</strong> {ui.nextStep}
      </p>
      <p className={styles.fine}>
        Why this urgency: {ui.urgency.reason} Simulated: nothing was sent to anyone.
      </p>
    </div>
  )
}

/** Renders any receptionist tool payload. `interactive` makes open times clickable (text chat). */
export function ReceptionistCard({
  ui,
  interactive = false,
}: {
  ui: unknown
  interactive?: boolean
}) {
  const p = parseUi(ui)
  if (!p) return null
  if (p.kind === 'listings') return <Listings ui={p} />
  if (p.kind === 'slots') return <Slots ui={p} interactive={interactive} />
  if (p.kind === 'appointment') return <Appointment ui={p} />
  return <HandoffCard ui={p} />
}
