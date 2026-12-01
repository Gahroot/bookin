import {
  parseUi,
  signalText,
  type BookingUi,
  type LeadUi,
  type SlotsUi,
} from '@/lib/demos/front-desk/ui'
import styles from './front-desk.module.css'

function LeadCard({ ui, latest }: { ui: LeadUi; latest: boolean }) {
  const known = ui.signals.filter((s) => s.value).length
  return (
    <div className={styles.card} data-card="lead" data-latest={latest}>
      <div className={styles.head}>
        <p className={styles.kicker}>Your project so far</p>
        <span className={styles.pill} data-tone={ui.qualified ? 'ok' : undefined}>
          {ui.qualified ? 'Ready for a call' : 'Still learning'}
        </span>
      </div>
      <div className={styles.progress}>
        <ol className={styles.segments} aria-hidden="true">
          {ui.signals.map((s) => (
            <li key={s.key} data-known={s.value ? 'true' : 'false'} />
          ))}
        </ol>
        <p className={styles.meterText}>
          {known} of {ui.signals.length} answered
          {latest ? '' : ' · updated below'}
        </p>
      </div>
      {latest && (
        <dl className={styles.signals}>
          {ui.signals.map((s) => (
            <div key={s.key} data-known={s.value ? 'true' : 'false'} data-key={s.key}>
              <dt>{s.label}</dt>
              <dd>{s.value ? signalText(s.value) : 'Not yet'}</dd>
            </div>
          ))}
        </dl>
      )}
      {latest && ui.matches.length > 0 && (
        <>
          <p className={styles.sub}>What Nolan could build</p>
          <ul className={styles.matches}>
            {ui.matches.map((m) => (
              <li key={m.id}>
                <strong>{m.title}</strong>
                <p>{m.what}</p>
                {m.source && (
                  <p>
                    <a className={styles.link} href={m.source} target="_blank" rel="noopener">
                      See the real work
                    </a>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function SlotsCard({ ui }: { ui: SlotsUi }) {
  return (
    <div className={styles.card} data-card="slots">
      <div className={styles.head}>
        <p className={styles.kicker}>Nolan’s calendar</p>
        <span className={styles.pill} data-tone="ok">
          Live
        </span>
      </div>
      {ui.days.length === 0 ? (
        <p className={styles.message}>No open times in that window.</p>
      ) : (
        <div className={styles.days}>
          {ui.days.map((d) => (
            <div key={d.date} className={styles.day}>
              <p>{d.label}</p>
              <div className={styles.times}>
                {d.slots.map((s) => (
                  <button
                    key={s.start}
                    type="button"
                    className={styles.time}
                    data-live-send={s.send}
                    aria-label={`Pick ${d.label} at ${s.label} ${ui.tzLabel}`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <div className={styles.foot}>
        <span>30-minute video call · times in {ui.tzLabel || ui.timeZone}</span>
        <a className={styles.link} href={ui.calUrl} target="_blank" rel="noopener">
          All times on Cal.com
        </a>
      </div>
    </div>
  )
}

const BOOKING_PILL = {
  booked: { text: 'Booked', tone: 'ok' },
  simulated: { text: 'Demo mode · not booked', tone: 'warn' },
  failed: { text: 'Not booked yet', tone: 'warn' },
} as const

function BookingCard({ ui }: { ui: BookingUi }) {
  const pill = BOOKING_PILL[ui.status]
  return (
    <div className={styles.card} data-card="booking">
      <div className={styles.head}>
        <p className={styles.kicker}>Call with Nolan</p>
        <span className={styles.pill} data-tone={pill.tone}>
          {pill.text}
        </span>
      </div>
      {ui.when && <p className={styles.when}>{ui.when}</p>}
      {(ui.name || ui.email) && (
        <p className={styles.who}>{[ui.name, ui.email].filter(Boolean).join(' · ')}</p>
      )}
      <p className={styles.message}>{ui.message}</p>
      {ui.status === 'booked' ? (
        ui.meetingUrl && (
          <a
            className={`btn btn-quiet ${styles.cta}`}
            href={ui.meetingUrl}
            target="_blank"
            rel="noopener"
          >
            Open the meeting link
          </a>
        )
      ) : (
        <a
          className={`btn btn-primary ${styles.cta}`}
          href={ui.calUrl}
          target="_blank"
          rel="noopener"
        >
          Confirm on Cal.com
        </a>
      )}
    </div>
  )
}

export function FrontDeskCard({ ui, latest = true }: { ui: unknown; latest?: boolean }) {
  const parsed = parseUi(ui)
  if (!parsed) return null
  if (parsed.kind === 'lead') return <LeadCard ui={parsed} latest={latest} />
  if (parsed.kind === 'slots') return <SlotsCard ui={parsed} />
  return <BookingCard ui={parsed} />
}
