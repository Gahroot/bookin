'use client'

import { useState } from 'react'
import { Markdown } from '@/components/live/Markdown'
import {
  asUi,
  documentFile,
  type ActionsUi,
  type DocumentUi,
  type FindingUi,
  type MeetingUi,
  type PeopleUi,
  type SearchUi,
  type Source,
} from '@/lib/demos/meeting-memory'
import styles from './meeting-memory.module.css'

const TAG_LABEL: Record<string, string> = {
  promise: 'Promise',
  concern: 'Concern',
  decision: 'Decision',
  action: 'Action',
  change: 'Change',
  risk: 'Risk',
  done: 'Done',
}

const TYPE_LABEL: Record<string, string> = {
  client: 'Client call',
  internal: 'Team meeting',
  sales: 'Sales call',
  vendor: 'Vendor call',
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function Tags({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null
  return (
    <span className={styles.tags}>
      {tags.map((t) => (
        <span key={t} className={styles.tag} data-tag={t}>
          {TAG_LABEL[t] ?? t}
        </span>
      ))}
    </span>
  )
}

function SearchCard({ ui }: { ui: SearchUi }) {
  return (
    <div className={styles.card} data-card="search">
      <div className={styles.head}>
        <p className={styles.kicker}>Transcript search</p>
        <span className={styles.pill}>
          {plural(ui.found, 'moment')} · {plural(ui.scope, 'meeting')} searched
        </span>
      </div>
      <p className={styles.title}>{ui.query ? `“${ui.query}”` : 'All moments'}</p>
      {ui.hits.length === 0 ? (
        <p className={styles.muted}>No moment in these meetings matches this search.</p>
      ) : (
        <ol className={styles.hits}>
          {ui.hits.map((h) => (
            <li key={h.ref}>
              <p className={styles.hitMeta}>
                <span className={styles.stamp}>{h.t}</span>
                <span>
                  {h.meeting} · {h.date}
                </span>
                <Tags tags={h.tags} />
              </p>
              <blockquote className={styles.quote}>
                <p>“{h.text}”</p>
                <footer>{h.speaker}</footer>
              </blockquote>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function MeetingCard({ ui }: { ui: MeetingUi }) {
  return (
    <div className={styles.card} data-card="meeting">
      <div className={styles.head}>
        <p className={styles.kicker}>Meeting</p>
        <span className={styles.pill}>{TYPE_LABEL[ui.type] ?? ui.type}</span>
      </div>
      <div>
        <p className={styles.title}>{ui.title}</p>
        <p className={styles.muted}>
          {ui.weekday} {ui.date} · {ui.start} · {ui.minutes} min
          {ui.client ? ` · ${ui.client}` : ''}
        </p>
      </div>
      <p>{ui.summary}</p>
      <ul className={styles.chips} aria-label="Participants">
        {ui.participants.map((p) => (
          <li key={p.name} title={p.org}>
            {p.name}
          </li>
        ))}
      </ul>
      {ui.moments.length > 0 && (
        <>
          <p className={styles.sub}>Key moments</p>
          <ol className={styles.hits}>
            {ui.moments.map((m) => (
              <li key={m.ref}>
                <p className={styles.hitMeta}>
                  <span className={styles.stamp}>{m.t}</span>
                  <span>{m.speaker}</span>
                  <Tags tags={m.tags} />
                </p>
                <p className={styles.line}>“{m.text}”</p>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}

function PeopleCard({ ui }: { ui: PeopleUi }) {
  return (
    <div className={styles.card} data-card="people">
      <div className={styles.head}>
        <p className={styles.kicker}>People{ui.query ? ` · “${ui.query}”` : ''}</p>
        <span className={styles.pill}>{ui.people.length} found</span>
      </div>
      <ul className={styles.people}>
        {ui.people.map((p) => (
          <li key={p.name}>
            <span className={styles.avatar} aria-hidden="true">
              {p.name.slice(0, 1)}
            </span>
            <div>
              <p className={styles.title}>{p.name}</p>
              <p className={styles.muted}>
                {p.role} · {p.org}
              </p>
              <p className={styles.muted}>
                {p.meetings} meetings{p.lastMet ? ` · last met ${p.lastMet}` : ''}
                {p.openActionItems > 0 ? ` · owes ${p.openActionItems}` : ''}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ActionsCard({ ui }: { ui: ActionsUi }) {
  const overdue = ui.items.filter((i) => i.overdue).length
  return (
    <div className={`${styles.card} ${styles.wide}`} data-card="actions">
      <div className={styles.head}>
        <p className={styles.kicker}>{ui.title}</p>
        <span className={styles.pill} data-tone={overdue ? 'warn' : undefined}>
          {overdue ? `${overdue} overdue · ` : ''}as of {ui.asOf}
        </span>
      </div>
      {ui.items.length === 0 ? (
        <p className={styles.muted}>No action items.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Task</th>
                <th scope="col">Owner</th>
                <th scope="col">Due</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {ui.items.map((i) => (
                <tr key={i.id} data-overdue={i.overdue ? 'true' : undefined}>
                  <td>
                    {i.task}
                    <span className={styles.cell}>
                      {i.client} · {i.sourceCite}
                    </span>
                    {i.latest && <span className={styles.cell}>Latest: {i.latest}</span>}
                  </td>
                  <td>{i.owner}</td>
                  <td className={styles.nowrap}>{i.due ?? '—'}</td>
                  <td>
                    <span
                      className={styles.pill}
                      data-tone={i.overdue ? 'warn' : i.status === 'done' ? 'ok' : undefined}
                    >
                      {i.overdue ? 'Overdue' : i.status === 'done' ? 'Done' : 'Open'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Sources({ sources }: { sources: Source[] }) {
  if (sources.length === 0) return null
  return (
    <ol className={styles.sources}>
      {sources.map((s) => (
        <li key={s.n}>
          <span className={styles.stamp}>[{s.n}]</span>{' '}
          <span>
            {s.meeting} · {s.date} · {s.t} · {s.speaker}
          </span>
          <q>{s.quote}</q>
        </li>
      ))}
    </ol>
  )
}

function FindingCard({ ui }: { ui: FindingUi }) {
  return (
    <div className={styles.card} data-card="finding">
      <div className={styles.head}>
        <p className={styles.kicker}>Saved finding</p>
        <span className={styles.pill} data-tone="ok">
          Saved
        </span>
      </div>
      <p className={styles.title}>{ui.title}</p>
      <div className={styles.body}>
        <Markdown text={ui.body} />
      </div>
      <Sources sources={ui.sources} />
    </div>
  )
}

function DocumentCard({ ui }: { ui: DocumentUi }) {
  const [copied, setCopied] = useState(false)
  const file = documentFile(ui)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(file)
      setCopied(true)
      setTimeout(() => {
        setCopied(false)
      }, 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className={`${styles.card} ${styles.wide}`} data-card="document">
      <div className={styles.head}>
        <p className={styles.kicker}>{ui.format === 'email' ? 'Draft email' : 'Document'}</p>
        <span className={styles.pill}>{ui.filename}</span>
      </div>
      <p className={styles.title}>
        {ui.format === 'email' ? 'Subject: ' : ''}
        {ui.title}
      </p>
      <div className={styles.body}>
        <Markdown text={ui.body} />
      </div>
      <Sources sources={ui.sources} />
      <div className={styles.actions}>
        <button type="button" className="btn btn-quiet" onClick={() => void copy()}>
          {copied ? 'Copied' : 'Copy'}
        </button>
        <a
          className="btn btn-quiet"
          href={`data:text/markdown;charset=utf-8,${encodeURIComponent(file)}`}
          download={ui.filename}
        >
          Download .md
        </a>
      </div>
    </div>
  )
}

export function MeetingMemoryCard({ ui: raw }: { ui: unknown }) {
  const ui = asUi(raw)
  if (!ui) return null
  switch (ui.kind) {
    case 'search':
      return <SearchCard ui={ui} />
    case 'meeting':
      return <MeetingCard ui={ui} />
    case 'people':
      return <PeopleCard ui={ui} />
    case 'actions':
      return <ActionsCard ui={ui} />
    case 'finding':
      return <FindingCard ui={ui} />
    case 'document':
      return <DocumentCard ui={ui} />
  }
}
