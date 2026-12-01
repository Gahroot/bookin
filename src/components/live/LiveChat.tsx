'use client'

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { track } from '@/lib/analytics/track'
import {
  replayTurn,
  sendTurn,
  type Item,
  type LiveEvent,
  type RecordedTurn,
} from '@/lib/live/stream'
import {
  applyEvent,
  dedupeText,
  hasSubstance,
  newTurn,
  toolCount,
  type Step,
  type Turn,
} from '@/lib/live/turns'
import { Markdown } from './Markdown'
import styles from './live.module.css'

export interface LiveChatProps {
  /** Engine demo slug: /api/demo/<slug>/chat */
  slug: string
  agentName: string
  agentRole: string
  greeting: string
  suggestions: readonly string[]
  /** Real runs captured with scripts/record-demo.mjs; replayed if live AI is unavailable. */
  recorded?: readonly RecordedTurn[]
  /** Renders `ui` payloads from tools (cards, documents, booking widgets) inside the conversation.
   *  Any element inside with `data-live-send="…"` sends that text as the visitor's next message when clicked. */
  renderUi?: (name: string, ui: unknown, meta: { latest: boolean }) => ReactNode
  placeholder?: string
  dataNote?: string
  /** Rewrites what is sent to the agent (e.g. adds a role tag); the visitor still sees what they typed. */
  transformMessage?: (message: string) => string
}

const ERRORS: Record<string, string> = {
  rate_limited: 'You’ve hit this demo’s hourly limit. Here’s a recorded real run instead.',
  busy: 'The live AI is busy with other visitors right now. Here’s a recorded real run instead.',
  usage: 'The live AI is resting for a moment. Here’s a recorded real run instead.',
  login: 'The live AI is reconnecting. Here’s a recorded real run instead.',
}
const ERROR_FALLBACK = 'The live AI didn’t answer. Here’s a recorded real run instead.'
const NO_RECORDING = 'The live AI didn’t answer. Please try again in a minute.'

type ToolStep = Extract<Step, { kind: 'tool' }>
function stateOf(s: ToolStep, t: Turn): 'ok' | 'fail' | 'run' | 'stop' {
  if (s.done) return s.ok ? 'ok' : 'fail'
  return t.status === 'streaming' ? 'run' : 'stop'
}

function duration(ms: number): string {
  if (ms < 1) return '<1 ms'
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`
}

const compact = (n: number) =>
  n >= 10_000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)

function pretty(v: unknown): string {
  try {
    const s = JSON.stringify(v, null, 2)
    return s.length > 6000 ? `${s.slice(0, 6000)}\n…` : s
  } catch {
    return String(v)
  }
}

export function LiveChat({
  slug,
  agentName,
  agentRole,
  greeting,
  suggestions,
  recorded = [],
  renderUi,
  placeholder = 'Ask anything…',
  dataNote = 'Synthetic data',
  transformMessage,
}: LiveChatProps) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [hoodOpen, setHoodOpen] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const nextId = useRef(1)
  const abort = useRef<AbortController | null>(null)
  const started = useRef(false)
  const scroller = useRef<HTMLDivElement>(null)
  const hood = useRef<HTMLElement>(null)
  /** Follow new output only while the visitor is at the bottom; reading back up isn't interrupted. */
  const stick = useRef(true)
  const inputId = useId()

  useEffect(() => {
    const el = scroller.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
  }, [turns])
  useEffect(() => () => abort.current?.abort(), [])

  const update = useCallback((id: number, ev: LiveEvent) => {
    setTurns((all) => all.map((t) => (t.id === id ? applyEvent(t, ev) : t)))
  }, [])

  const send = useCallback(
    async (raw: string) => {
      const message = raw.trim()
      if (!message || busy) return
      if (!started.current) {
        started.current = true
        track('demo_run', { source: slug })
      }
      const ac = new AbortController()
      abort.current = ac
      const id = nextId.current++
      setBusy(true)
      setNotice('')
      setDraft('')
      setSelected(id)
      stick.current = true
      setTurns((all) => [...all, newTurn(id, message)])
      const wire = transformMessage ? transformMessage(message) : message
      const outcome = await sendTurn(
        slug,
        wire,
        items,
        (ev) => {
          update(id, ev)
        },
        ac.signal
      )
      if (outcome.ok) {
        setItems(outcome.items)
        setTurns((all) => all.map((t) => (t.id === id ? { ...t, status: 'done' } : t)))
      } else if (outcome.code === 'aborted') {
        setTurns((all) =>
          all.map((t) => (t.id === id ? { ...t, status: 'error', error: 'stopped' } : t))
        )
      } else {
        const exact = recorded.find((r) => r.message === wire)
        // A recorded opener only stands in for an opener: mid-conversation it would answer a different question.
        const take = exact ?? (items.length === 0 ? recorded[0] : undefined)
        setTurns((all) => all.filter((t) => t.id !== id))
        if (take) {
          setNotice(ERRORS[outcome.code] ?? ERROR_FALLBACK)
          const rid = nextId.current++
          setSelected(rid)
          // Recorded messages may carry wire-only tags (e.g. "[Role: asset_manager] "); never show them.
          const shown = exact ? message : take.message.replace(/^\s*\[[^\]]{1,40}\]\s*/, '')
          setTurns((all) => [...all, newTurn(rid, shown, true)])
          await replayTurn(
            take,
            (ev) => {
              update(rid, ev)
            },
            { signal: ac.signal }
          )
          setTurns((all) => all.map((t) => (t.id === rid ? { ...t, status: 'done' } : t)))
        } else {
          setNotice(NO_RECORDING)
          setDraft(message)
        }
      }
      setBusy(false)
    },
    [busy, items, recorded, slug, transformMessage, update]
  )

  const stop = () => {
    abort.current?.abort()
  }
  const reset = () => {
    abort.current?.abort()
    setTurns([])
    setItems([])
    setNotice('')
    setSelected(null)
  }

  const hoodTurn = turns.find((t) => t.id === selected) ?? turns.at(-1)
  const hoodSteps = (hoodTurn?.steps ?? []).filter(
    (s) => s.kind !== 'thinking' || hasSubstance(s.text)
  )
  // Cards a later tool call has replaced (e.g. an updated lead profile) can render compactly.
  const lastUi = new Map<string, string>()
  for (const t of turns) for (const u of t.uis) lastUi.set(u.name, `${t.id}:${u.id}`)

  const openHood = (id: number) => {
    setSelected(id)
    setHoodOpen(true)
    // On narrow screens the panel sits below the chat: bring it into view.
    requestAnimationFrame(() => {
      const el = hood.current
      if (el && el.getBoundingClientRect().top > window.innerHeight * 0.6)
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  return (
    <div className={styles.shell} data-live-demo={slug}>
      <section className={styles.chat} aria-label={`Conversation with ${agentName}`}>
        <header className={styles.chatHead}>
          <span className={styles.avatar} aria-hidden="true">
            {agentName.slice(0, 1)}
          </span>
          <div className={styles.who}>
            <p className={styles.name}>{agentName}</p>
            <p className={styles.role}>{agentRole}</p>
          </div>
          <span className={styles.live}>
            <span className={styles.liveDot} aria-hidden="true" /> Live AI
          </span>
          <span className={styles.badge}>{dataNote}</span>
        </header>

        <div
          className={styles.log}
          ref={scroller}
          aria-live="polite"
          aria-busy={busy}
          onScroll={(e) => {
            const el = e.currentTarget
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
          }}
        >
          <div className={styles.agentMsg}>
            <Markdown text={greeting} />
          </div>
          {turns.map((t) => (
            <div key={t.id} className={styles.turn}>
              <p className={styles.userMsg}>{t.user}</p>
              {t.recorded && <p className={styles.recorded}>Recorded real run</p>}
              {t.steps.some((s) => s.kind !== 'usage') && (
                <button
                  type="button"
                  className={styles.activity}
                  onClick={() => {
                    openHood(t.id)
                  }}
                  aria-label="Show what the AI did for this answer"
                >
                  {t.steps
                    .filter((s): s is ToolStep => s.kind === 'tool')
                    .map((s) => (
                      <span key={s.id} className={styles.chip} data-state={stateOf(s, t)}>
                        {s.label}
                      </span>
                    ))}
                  {toolCount(t) === 0 && (
                    <span
                      className={styles.chip}
                      data-state={
                        t.status === 'streaming' ? 'run' : t.status === 'error' ? 'stop' : 'ok'
                      }
                    >
                      Thinking
                    </span>
                  )}
                  <span className={styles.hoodLink}>
                    Under the hood <span aria-hidden="true">→</span>
                  </span>
                </button>
              )}
              {renderUi &&
                t.uis.map((u) => (
                  // Clicks on [data-live-send] inside custom UI send that text as the next message.
                  <div
                    key={u.id}
                    className={styles.uiBlock}
                    onClick={(e) => {
                      const el = (e.target as HTMLElement).closest('[data-live-send]')
                      const msg = el?.getAttribute('data-live-send')
                      if (msg) void send(msg)
                    }}
                  >
                    {renderUi(u.name, u.ui, { latest: lastUi.get(u.name) === `${t.id}:${u.id}` })}
                  </div>
                ))}
              {t.error === 'stopped' && !t.text && (
                <p className={styles.stopped}>Stopped before an answer.</p>
              )}
              {(t.text || t.status === 'streaming') && (
                <div className={styles.agentMsg}>
                  {t.text ? (
                    <Markdown text={dedupeText(t.text)} />
                  ) : (
                    <span className={styles.typing} aria-label="Working" />
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}

        {turns.length === 0 && (
          <div className={styles.suggestions}>
            {suggestions.map((s) => (
              <button key={s} type="button" onClick={() => void send(s)} disabled={busy}>
                {s}
              </button>
            ))}
          </div>
        )}

        <form
          className={styles.composer}
          onSubmit={(e) => {
            e.preventDefault()
            void send(draft)
          }}
        >
          <label htmlFor={inputId} className="sr-only">
            Message {agentName}
          </label>
          <textarea
            id={inputId}
            rows={1}
            value={draft}
            maxLength={2000}
            placeholder={placeholder}
            onChange={(e) => {
              setDraft(e.target.value)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void send(draft)
              }
            }}
          />
          {busy ? (
            <button type="button" className="btn btn-quiet" onClick={stop}>
              Stop
            </button>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>
              Send
            </button>
          )}
        </form>
        <div className={styles.foot}>
          <span>{hoodTurn?.model ? `${hoodTurn.model} · live` : 'Live AI'}</span>
          {turns.length > 0 && (
            <button type="button" onClick={reset} className={styles.resetBtn}>
              Start over
            </button>
          )}
          <button
            type="button"
            className={styles.hoodToggle}
            onClick={() => {
              setHoodOpen((o) => !o)
            }}
            aria-expanded={hoodOpen}
          >
            {hoodOpen ? 'Hide' : 'Show'} under the hood
          </button>
        </div>
      </section>

      <aside
        className={styles.hood}
        data-open={hoodOpen}
        aria-label="Under the hood"
        ref={hood}
        tabIndex={-1}
      >
        <header className={styles.hoodHead}>
          <p className={styles.kicker}>Under the hood</p>
          <p className={styles.hoodSub}>
            Every step the agent took for {hoodTurn ? 'this answer' : 'an answer'}: its reasoning
            summary, each tool it called with the exact inputs and outputs, and where facts came
            from.
          </p>
        </header>
        {!hoodTurn && <p className={styles.empty}>Ask a question to watch the agent work.</p>}
        {hoodTurn && (
          <ol className={styles.steps}>
            {hoodSteps.map((s, i) => (
              <li key={i} className={styles.step} data-kind={s.kind}>
                {s.kind === 'thinking' && (
                  <>
                    <p className={styles.stepTitle}>Reasoning summary</p>
                    <div className={styles.thinking}>
                      <Markdown text={s.text} />
                    </div>
                  </>
                )}
                {s.kind === 'said' && (
                  <>
                    <p className={styles.stepTitle}>Drafted before checking</p>
                    <div className={styles.thinking}>
                      <Markdown text={s.text} />
                    </div>
                  </>
                )}
                {s.kind === 'tool' && (
                  <>
                    <p className={styles.stepTitle}>
                      <span className={styles.dot} data-state={stateOf(s, hoodTurn)} />
                      {s.label}
                      {s.done && <span className={styles.ms}>{duration(s.ms)}</span>}
                    </p>
                    <p className={styles.toolName}>
                      Tool <code>{s.name}</code>
                      {stateOf(s, hoodTurn) === 'stop' && ' · stopped'}
                    </p>
                    <div className={styles.io}>
                      <details>
                        <summary>What it sent</summary>
                        <pre>{pretty(s.args)}</pre>
                      </details>
                      {s.done && (
                        <details>
                          <summary>What came back</summary>
                          <pre>{pretty(s.result)}</pre>
                        </details>
                      )}
                    </div>
                    {s.citations.length > 0 && (
                      <ul className={styles.cites} aria-label="Sources">
                        {s.citations.map((c) => (
                          <li key={c.id}>
                            <span className={styles.citeId}>{c.id}</span> {c.title}
                            {c.quote && <q>{c.quote}</q>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
                {s.kind === 'usage' && (
                  <p className={styles.usage}>
                    <span>Model call</span>
                    <span>
                      {(s.ms / 1000).toFixed(1)} s · {compact(s.inputTokens)} tokens read ·{' '}
                      {compact(s.outputTokens)} written
                    </span>
                  </p>
                )}
              </li>
            ))}
            {hoodTurn.status === 'streaming' && (
              <li className={styles.step} data-kind="working">
                <span className={styles.typing} aria-hidden="true" /> Working…
              </li>
            )}
            {hoodTurn.status !== 'streaming' && hoodSteps.length === 0 && (
              <li className={styles.empty}>
                {hoodTurn.error === 'stopped'
                  ? 'Stopped before the agent did anything.'
                  : 'No tools were needed for this answer.'}
              </li>
            )}
          </ol>
        )}
      </aside>
    </div>
  )
}
