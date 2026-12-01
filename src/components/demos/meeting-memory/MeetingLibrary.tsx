import { LIBRARY, shortDate, weekdayOf } from '@/lib/demos/meeting-memory'
import styles from './meeting-memory.module.css'

const KIND_LABEL = { client: 'Client', internal: 'Team', sales: 'Sales', vendor: 'Vendor' } as const

/** The invented meeting library the AI searches, newest first. */
export function MeetingLibrary() {
  const meetings = [...LIBRARY.meetings].reverse()
  const moments = meetings.reduce((n, m) => n + m.moments, 0)
  return (
    <section className={styles.library} aria-labelledby="mm-library">
      <div className={styles.libraryHead}>
        <h2 id="mm-library" className="text-2xl font-semibold">
          What the AI searches
        </h2>
        <p className="text-ink-muted">
          {meetings.length} meetings and {moments} transcript moments at {LIBRARY.company}.{' '}
          {LIBRARY.about}
        </p>
      </div>
      <ul className={styles.libraryList}>
        {meetings.map((m) => (
          <li key={m.id}>
            <details>
              <summary>
                <span className={styles.libDate}>
                  {weekdayOf(m.date)} {shortDate(m.date)}
                </span>
                <span className={styles.libTitle}>{m.title}</span>
                <span className={styles.pill} data-kind={m.kind}>
                  {KIND_LABEL[m.kind]}
                </span>
              </summary>
              <p>{m.summary}</p>
              <p className={styles.muted}>
                {m.start} · {m.minutes} min · {m.moments} moments ·{' '}
                {m.participants.map((p) => p.name).join(', ')}
              </p>
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}
