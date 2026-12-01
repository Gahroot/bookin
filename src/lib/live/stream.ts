// Client for the live demo runtime (engine /api/demo/<slug>/chat, proxied by the site's /api/demo rewrite).

export interface Citation {
  id: string
  title: string
  quote?: string
  source?: string
}

export type Item =
  | { role: 'user' | 'assistant'; content: string }
  | { type: 'function_call'; call_id: string; name: string; arguments: string }
  | { type: 'function_call_output'; call_id: string; output: string }

export type LiveEvent =
  | { event: 'meta'; data: { model: string; demo: string; runtime: string } }
  | { event: 'text'; data: { delta: string } }
  | { event: 'thinking'; data: { delta: string } }
  | { event: 'tool_call'; data: { id: string; name: string; label: string; args: unknown } }
  | {
      event: 'tool_result'
      data: {
        id: string
        name: string
        ok: boolean
        ms: number
        result: unknown
        citations: Citation[]
      }
    }
  | { event: 'ui'; data: { id: string; name: string; ui: unknown } }
  | {
      event: 'usage'
      data: { step: number; ms: number; inputTokens: number; outputTokens: number }
    }
  | { event: 'done'; data: { items: Item[] } }
  | { event: 'error'; data: { code: string } }

/** A real run captured from the live runtime, replayed when live AI is unavailable. */
export interface RecordedTurn {
  message: string
  events: LiveEvent[]
}

const KNOWN = new Set([
  'meta',
  'text',
  'thinking',
  'tool_call',
  'tool_result',
  'ui',
  'usage',
  'done',
  'error',
])

export function parseBlock(block: string): LiveEvent | null {
  let event = ''
  const data: string[] = []
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim()
    else if (line.startsWith('data:')) data.push(line.slice(5).trimStart())
  }
  if (!KNOWN.has(event) || data.length === 0) return null
  try {
    const parsed: unknown = JSON.parse(data.join('\n'))
    return { event, data: parsed } as LiveEvent
  } catch {
    return null
  }
}

export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<LiveEvent> {
  const reader = body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true }).replace(/\r\n/g, '\n')
    let i = buf.indexOf('\n\n')
    while (i >= 0) {
      const ev = parseBlock(buf.slice(0, i))
      buf = buf.slice(i + 2)
      if (ev) yield ev
      i = buf.indexOf('\n\n')
    }
  }
  const tail = parseBlock(buf)
  if (tail) yield tail
}

export type TurnOutcome = { ok: true; items: Item[] } | { ok: false; code: string }

/** Sends one turn and feeds every event to `onEvent`. Never throws for HTTP or stream failures. */
export async function sendTurn(
  slug: string,
  message: string,
  items: Item[],
  onEvent: (e: LiveEvent) => void,
  signal?: AbortSignal
): Promise<TurnOutcome> {
  let res: Response
  try {
    res = await fetch(`/api/demo/${slug}/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message, items }),
      ...(signal ? { signal } : {}),
    })
  } catch {
    return { ok: false, code: signal?.aborted ? 'aborted' : 'network' }
  }
  if (!res.ok || !res.body) {
    const code = res.status === 429 ? 'rate_limited' : res.status === 503 ? 'busy' : 'error'
    return { ok: false, code }
  }
  try {
    for await (const ev of readEvents(res.body)) {
      onEvent(ev)
      if (ev.event === 'done') return { ok: true, items: ev.data.items }
      if (ev.event === 'error') return { ok: false, code: ev.data.code }
    }
  } catch {
    return { ok: false, code: signal?.aborted ? 'aborted' : 'network' }
  }
  return { ok: false, code: 'incomplete' }
}

/** Replays a recorded run with natural pacing. */
export async function replayTurn(
  turn: RecordedTurn,
  onEvent: (e: LiveEvent) => void,
  {
    signal,
    sleep = (ms: number) => new Promise((r) => setTimeout(r, ms)),
  }: {
    signal?: AbortSignal
    sleep?: (ms: number) => Promise<unknown>
  } = {}
): Promise<void> {
  for (const ev of turn.events) {
    if (signal?.aborted) return
    if (ev.event === 'done' || ev.event === 'error') continue
    await sleep(ev.event === 'text' ? 18 : ev.event === 'tool_result' ? 450 : 60)
    onEvent(ev)
  }
}
