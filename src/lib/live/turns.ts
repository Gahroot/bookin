import type { Citation, LiveEvent } from './stream'

export type Step =
  | { kind: 'thinking'; text: string }
  /** Text the model wrote before deciding to use a tool; the bubble keeps only the final answer. */
  | { kind: 'said'; text: string }
  | {
      kind: 'tool'
      id: string
      name: string
      label: string
      args: unknown
      done: boolean
      ok: boolean
      ms: number
      result: unknown
      citations: Citation[]
    }
  | { kind: 'usage'; ms: number; inputTokens: number; outputTokens: number }

export interface UiBlock {
  id: string
  name: string
  ui: unknown
}

export interface Turn {
  id: number
  user: string
  text: string
  steps: Step[]
  uis: UiBlock[]
  status: 'streaming' | 'done' | 'error'
  recorded: boolean
  model: string
  error: string
}

export function newTurn(id: number, user: string, recorded = false): Turn {
  return {
    id,
    user,
    text: '',
    steps: [],
    uis: [],
    status: 'streaming',
    recorded,
    model: '',
    error: '',
  }
}

/** Pure reducer: folds one runtime event into a turn. */
export function applyEvent(turn: Turn, ev: LiveEvent): Turn {
  switch (ev.event) {
    case 'meta':
      return { ...turn, model: ev.data.model }
    case 'text':
      return { ...turn, text: turn.text + ev.data.delta }
    case 'thinking': {
      const last = turn.steps.at(-1)
      if (last && last.kind === 'thinking') {
        return {
          ...turn,
          steps: [...turn.steps.slice(0, -1), { ...last, text: last.text + ev.data.delta }],
        }
      }
      if (!ev.data.delta.trim()) return turn
      return { ...turn, steps: [...turn.steps, { kind: 'thinking', text: ev.data.delta }] }
    }
    case 'tool_call':
      return {
        ...turn,
        text: '',
        steps: [
          ...turn.steps,
          ...(turn.text.trim() ? [{ kind: 'said' as const, text: turn.text }] : []),
          {
            kind: 'tool',
            id: ev.data.id,
            name: ev.data.name,
            label: ev.data.label,
            args: ev.data.args,
            done: false,
            ok: false,
            ms: 0,
            result: null,
            citations: [],
          },
        ],
      }
    case 'tool_result':
      return {
        ...turn,
        steps: turn.steps.map((s) =>
          s.kind === 'tool' && s.id === ev.data.id
            ? {
                ...s,
                done: true,
                ok: ev.data.ok,
                ms: ev.data.ms,
                result: ev.data.result,
                citations: ev.data.citations,
              }
            : s
        ),
      }
    case 'ui':
      return { ...turn, uis: [...turn.uis, { id: ev.data.id, name: ev.data.name, ui: ev.data.ui }] }
    case 'usage':
      return {
        ...turn,
        steps: [
          ...turn.steps,
          {
            kind: 'usage',
            ms: ev.data.ms,
            inputTokens: ev.data.inputTokens,
            outputTokens: ev.data.outputTokens,
          },
        ],
      }
    case 'done':
      return { ...turn, status: 'done' }
    case 'error':
      return { ...turn, status: 'error', error: ev.data.code }
  }
}

export function toolCount(turn: Turn): number {
  return turn.steps.filter((s) => s.kind === 'tool').length
}

/** A reasoning summary worth showing: more than a lone bold title like "**Waiting for input**". */
export function hasSubstance(text: string): boolean {
  const body = text
    .replace(/^\s*(\*\*[^*\n]+\*\*|#{1,4}\s+.*)\s*$/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  return body.length >= 24
}

/** Models occasionally emit the same answer twice in one message ("…today?An AI…today?"): keep one copy. */
export function dedupeText(text: string): string {
  const s = text.trim()
  const norm = (x: string) => x.replace(/\s+/g, ' ').trim()
  for (let k = Math.floor(s.length / 2) - 8; k <= Math.ceil(s.length / 2) + 8; k++) {
    if (k < 20 || k >= s.length || !/[.!?)]/.test(s[k - 1] ?? '')) continue
    if (norm(s.slice(0, k)) === norm(s.slice(k))) return s.slice(0, k)
  }
  return text
}
