'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { track } from '@/lib/analytics/track'
import {
  clock,
  functionCall,
  parseUi,
  reduceTranscript,
  toolLabel,
  transcriptEvent,
  transcriptText,
  type HandoffUi,
  type Line,
} from '@/lib/demos/voice-receptionist/ui'
import { HandoffCard, ReceptionistCard } from './ReceptionistCards'
import styles from './voice-receptionist.module.css'

const SLUG = 'voice-receptionist'
const LIMIT_S = 300
const WRAP_UP_S = 270

type Phase = 'idle' | 'connecting' | 'live' | 'ended' | 'error'
interface Chip {
  id: string
  name: string
  state: 'run' | 'ok' | 'fail'
}

function micError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Microphone access is blocked. Allow the microphone for this site (the icon in your browser’s address bar), then press Call again. Or use the text chat below.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return 'No microphone was found. Plug one in and try again, or use the text chat below.'
  if (name === 'NotReadableError')
    return 'Your microphone is in use by another app. Close it there and try again, or use the text chat below.'
  return 'Couldn’t start your microphone. Try again, or use the text chat below.'
}

async function runTool(name: string, args: Record<string, unknown>) {
  const res = await fetch(`/api/demo/${SLUG}/tool`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, args }),
  })
  if (!res.ok) throw new Error(`tool ${res.status}`)
  const body: unknown = await res.json()
  const rec = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
  return { ok: rec.ok === true, result: rec.result ?? null, ui: rec.ui }
}

export function VoiceCall() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState('')
  const [lines, setLines] = useState<Line[]>([])
  const [chips, setChips] = useState<Chip[]>([])
  const [cards, setCards] = useState<unknown[]>([])
  const [handoff, setHandoff] = useState<HandoffUi | null>(null)
  const [summarizing, setSummarizing] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  const pc = useRef<RTCPeerConnection | null>(null)
  const dc = useRef<RTCDataChannel | null>(null)
  const mic = useRef<MediaStream | null>(null)
  const actx = useRef<AudioContext | null>(null)
  const raf = useRef(0)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const audio = useRef<HTMLAudioElement>(null)
  const meter = useRef<HTMLDivElement>(null)
  const logEl = useRef<HTMLOListElement>(null)
  const linesRef = useRef<Line[]>([])
  const handoffRef = useRef<HandoffUi | null>(null)
  const live = useRef(false)

  useEffect(() => {
    const el = logEl.current
    if (el) el.scrollTop = el.scrollHeight
  }, [lines, chips])

  /** Stops the mic, audio graph, timer and peer connection. Safe to call twice. */
  const teardown = useCallback(() => {
    live.current = false
    cancelAnimationFrame(raf.current)
    if (timer.current) clearInterval(timer.current)
    timer.current = null
    mic.current?.getTracks().forEach((t) => {
      t.stop()
    })
    mic.current = null
    dc.current?.close()
    dc.current = null
    pc.current?.getSenders().forEach((s) => s.track?.stop())
    pc.current?.close()
    pc.current = null
    void actx.current?.close().catch(() => undefined)
    actx.current = null
    if (audio.current) audio.current.srcObject = null
    meter.current?.style.setProperty('--you', '0')
    meter.current?.style.setProperty('--ava', '0')
  }, [])

  useEffect(() => teardown, [teardown])

  const send = (msg: object) => {
    const ch = dc.current
    if (ch && ch.readyState === 'open') ch.send(JSON.stringify(msg))
  }

  const hangUp = useCallback(async () => {
    if (!live.current && !pc.current) return
    teardown()
    setPhase('ended')
    const text = transcriptText(linesRef.current)
    if (handoffRef.current || !text) return
    // Ava didn't write the handoff before the call ended: build it from the transcript.
    setSummarizing(true)
    try {
      const r = await runTool('summarize_call', { transcript: text })
      const ui = parseUi(r.ui)
      if (ui?.kind === 'handoff') {
        handoffRef.current = ui
        setHandoff(ui)
      }
    } catch {
      // The transcript stays on screen; the handoff card just doesn't appear.
    }
    setSummarizing(false)
  }, [teardown])

  const onTool = async (callId: string, name: string, args: Record<string, unknown>) => {
    setChips((all) => [...all, { id: callId, name, state: 'run' }])
    let output: unknown
    let ok = false
    try {
      const r = await runTool(name, args)
      ok = r.ok
      output = r.result
      const ui = parseUi(r.ui)
      if (ui?.kind === 'handoff') {
        handoffRef.current = ui
        setHandoff(ui)
      } else if (ui) setCards((all) => [...all, r.ui].slice(-3))
    } catch {
      output = { error: 'The tool did not answer. Apologize and offer to have an agent call back.' }
    }
    setChips((all) => all.map((c) => (c.id === callId ? { ...c, state: ok ? 'ok' : 'fail' } : c)))
    send({
      type: 'conversation.item.create',
      item: { type: 'function_call_output', call_id: callId, output: JSON.stringify(output) },
    })
    send({ type: 'response.create' })
  }

  const onMessage = (raw: string) => {
    let msg: unknown
    try {
      msg = JSON.parse(raw)
    } catch {
      return
    }
    const ev = transcriptEvent(msg)
    if (ev) {
      linesRef.current = reduceTranscript(linesRef.current, ev)
      setLines(linesRef.current)
      return
    }
    const call = functionCall(msg)
    if (call) void onTool(call.callId, call.name, call.args)
  }

  /** Mic and Ava levels drawn straight onto CSS variables (no re-render per frame). */
  const startMeter = (ctx: AudioContext, you: MediaStream, ava: MediaStream | null) => {
    const make = (s: MediaStream) => {
      const a = ctx.createAnalyser()
      a.fftSize = 512
      ctx.createMediaStreamSource(s).connect(a)
      return a
    }
    const a1 = make(you)
    const a2 = ava ? make(ava) : null
    const buf = new Float32Array(512)
    const level = (a: AnalyserNode) => {
      a.getFloatTimeDomainData(buf)
      let sum = 0
      for (const v of buf) sum += v * v
      const v = Math.sqrt(sum / buf.length) * 4
      // Gate room noise so a silent line reads as an empty bar, not a sliver.
      return v < 0.04 ? 0 : Math.min(1, v)
    }
    const tick = () => {
      meter.current?.style.setProperty('--you', level(a1).toFixed(3))
      if (a2) meter.current?.style.setProperty('--ava', level(a2).toFixed(3))
      raf.current = requestAnimationFrame(tick)
    }
    cancelAnimationFrame(raf.current)
    tick()
  }

  const start = async () => {
    setError('')
    const devices = navigator.mediaDevices as MediaDevices | undefined
    if (typeof RTCPeerConnection === 'undefined' || !devices) {
      setError(
        'This browser can’t place voice calls. Try a current Chrome, Safari or Firefox, or use the text chat below.'
      )
      setPhase('error')
      return
    }
    setPhase('connecting')
    setLines([])
    setChips([])
    setCards([])
    setHandoff(null)
    setElapsed(0)
    linesRef.current = []
    handoffRef.current = null
    track('demo_run', { source: `${SLUG}-voice` })

    let stream: MediaStream
    try {
      stream = await devices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
    } catch (e) {
      setError(micError(e))
      setPhase('error')
      return
    }
    mic.current = stream
    const ctx = new AudioContext()
    actx.current = ctx
    startMeter(ctx, stream, null)

    const peer = new RTCPeerConnection()
    pc.current = peer
    for (const t of stream.getAudioTracks()) peer.addTrack(t, stream)
    peer.ontrack = (e) => {
      const remote = e.streams[0] ?? new MediaStream([e.track])
      if (audio.current) {
        audio.current.srcObject = remote
        void audio.current.play().catch(() => undefined)
      }
      if (actx.current) startMeter(actx.current, stream, remote)
    }
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'failed' && live.current) {
        setError('The call dropped. Press Call to try again.')
        void hangUp()
      }
    }
    const channel = peer.createDataChannel('oai-events')
    dc.current = channel
    channel.onopen = () => {
      live.current = true
      setPhase('live')
      const t0 = Date.now()
      let warned = false
      timer.current = setInterval(() => {
        const s = (Date.now() - t0) / 1000
        setElapsed(s)
        if (s >= WRAP_UP_S && !warned) {
          warned = true
          send({
            type: 'conversation.item.create',
            item: {
              type: 'message',
              role: 'system',
              content: [
                {
                  type: 'input_text',
                  text: 'Time is nearly up (30 seconds left). Wrap up now: create the handoff and say goodbye.',
                },
              ],
            },
          })
        }
        if (s >= LIMIT_S) void hangUp()
      }, 250)
      send({ type: 'response.create' })
    }
    channel.onmessage = (e: MessageEvent<string>) => {
      onMessage(e.data)
    }

    try {
      const offer = await peer.createOffer()
      await peer.setLocalDescription(offer)
      const res = await fetch(`/api/demo/${SLUG}/voice`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sdp: offer.sdp }),
      })
      if (!res.ok) {
        throw new Error(
          res.status === 429
            ? 'You’ve used this demo’s calls for the hour. The text chat below still works.'
            : 'The voice line is busy right now. Try again in a minute, or use the text chat below.'
        )
      }
      const answer = await res.text()
      // Hung up while connecting: the peer is already closed.
      if (peer.signalingState === 'closed') return
      await peer.setRemoteDescription({ type: 'answer', sdp: answer })
    } catch (e) {
      teardown()
      setError(
        e instanceof Error && e.message.includes('.')
          ? e.message
          : 'Couldn’t connect the call. Try again, or use the text chat below.'
      )
      setPhase('error')
    }
  }

  const inCall = phase === 'connecting' || phase === 'live'
  const left = LIMIT_S - elapsed

  return (
    <section className={styles.call} aria-label="Voice call with Ava" data-phase={phase}>
      <div className={styles.callTop}>
        <div className={styles.phone}>
          <span className={styles.avatar} aria-hidden="true">
            A
          </span>
          <div>
            <p className={styles.name}>Ava · Harborline Realty</p>
            <p className={styles.status} role="status">
              {phase === 'idle' && 'AI receptionist · fictional brokerage · up to 5 minutes'}
              {phase === 'connecting' && 'Connecting…'}
              {phase === 'live' && (
                <>
                  On the call · <span data-warn={left <= 30}>{clock(left)} left</span>
                </>
              )}
              {phase === 'ended' && `Call ended after ${clock(elapsed)}`}
              {phase === 'error' && 'Call not connected'}
            </p>
          </div>
        </div>

        {inCall && (
          <div className={styles.meter} ref={meter} aria-hidden="true">
            <span className={styles.meterLabel}>You</span>
            <span className={styles.bar} data-who="you" />
            <span className={styles.meterLabel}>Ava</span>
            <span className={styles.bar} data-who="ava" />
          </div>
        )}

        {inCall ? (
          <button type="button" className={styles.hangup} onClick={() => void hangUp()}>
            Hang up
          </button>
        ) : (
          <button type="button" className={styles.dial} onClick={() => void start()}>
            {phase === 'ended' ? 'Call again' : phase === 'error' ? 'Try again' : 'Call Ava'}
          </button>
        )}
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.callBody}>
        <div className={styles.transcript}>
          <p className={styles.kicker}>{inCall ? 'Live transcript' : 'Transcript'}</p>
          <ol ref={logEl} className={styles.lines} aria-live="polite">
            {lines.length === 0 && (
              <li className={styles.hint}>
                {phase === 'idle' || phase === 'error'
                  ? 'Press Call Ava and allow the microphone. Try: “Do you have any condos in Harbor Point?” or “I want to sell my house.”'
                  : 'Ava is picking up…'}
              </li>
            )}
            {lines.map((l) => (
              <li key={l.key} className={styles.line} data-who={l.who}>
                <span className={styles.who}>{l.who === 'ava' ? 'Ava' : 'You'}</span>
                {l.text || <span aria-label="Transcribing">…</span>}
              </li>
            ))}
          </ol>
          {chips.length > 0 && (
            <div className={styles.chips} aria-label="What Ava did">
              {chips.map((c) => (
                <span key={c.id} className={styles.chip} data-state={c.state}>
                  {toolLabel(c.name)}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className={styles.side}>
          <p className={styles.kicker}>On Ava’s screen</p>
          {handoff ? (
            <HandoffCard ui={handoff} />
          ) : summarizing ? (
            <p className={styles.empty} role="status">
              Writing the agent handoff from the call…
            </p>
          ) : cards.length > 0 ? (
            cards.map((ui, i) => <ReceptionistCard key={i} ui={ui} />)
          ) : (
            <p className={styles.empty}>
              Listings, open times and bookings Ava looks up show here. When the call ends, you’ll
              see the handoff note the human agent gets.
            </p>
          )}
        </div>
      </div>
      <audio ref={audio} autoPlay className="sr-only" />
    </section>
  )
}
