// Shapes of the `ui` payloads the voice-receptionist engine tools return, with defensive parsers,
// plus the pure transcript reducer the voice call uses.

export interface ListingCard {
  id: string
  address: string
  area: string
  type: string
  status: string
  priceText: string
  beds: number
  baths: number
  sqft: number
  agent: string
}
export interface ListingsUi {
  kind: 'listings'
  exact: boolean
  listings: ListingCard[]
}
export interface SlotOption {
  slotId: string
  day: string
  time: string
  agent: string
}
export interface SlotsUi {
  kind: 'slots'
  purpose: string
  minutes: number
  agent: string
  address: string | null
  note: string | null
  slots: SlotOption[]
}
export interface AppointmentUi {
  kind: 'appointment'
  confirmation: string
  purpose: string
  day: string
  time: string
  agent: string
  callerName: string
  place: string
  note: string
}
export type Urgency = 'high' | 'medium' | 'low'
export interface HandoffUi {
  kind: 'handoff'
  ref: string
  caller: string
  intentLabel: string
  area: string | null
  budget: string | null
  timelineLabel: string
  preApprovalLabel: string
  urgency: { level: Urgency; label: string; reason: string }
  listings: { id: string; address: string; priceText: string; status: string }[]
  appointment: {
    confirmation: string
    purpose: string
    day: string
    time: string
    agent: string
  } | null
  requestedHuman: boolean
  summary: string
  nextStep: string
  agent: { name: string; role: string }
}
export type ReceptionistUi = ListingsUi | SlotsUi | AppointmentUi | HandoffUi

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const s = (v: unknown): string => (typeof v === 'string' ? v : '')
const opt = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)
const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const list = (v: unknown): Rec[] => (Array.isArray(v) ? v.filter(isRec) : [])

function listing(r: Rec): ListingCard {
  return {
    id: s(r.id),
    address: s(r.address),
    area: s(r.area),
    type: s(r.type),
    status: s(r.status),
    priceText: s(r.price_text),
    beds: n(r.beds),
    baths: n(r.baths),
    sqft: n(r.sqft),
    agent: s(r.agent),
  }
}

/** Parses a tool `ui` payload; unknown or malformed payloads return null and render nothing. */
export function parseUi(ui: unknown): ReceptionistUi | null {
  if (!isRec(ui)) return null
  switch (ui.kind) {
    case 'listings': {
      const listings = list(ui.listings)
        .map(listing)
        .filter((l) => l.address)
      return listings.length ? { kind: 'listings', exact: ui.exact === true, listings } : null
    }
    case 'slots':
      return {
        kind: 'slots',
        purpose: s(ui.purpose),
        minutes: n(ui.minutes),
        agent: s(ui.agent),
        address: opt(ui.address),
        note: opt(ui.note),
        slots: list(ui.slots).map((r) => ({
          slotId: s(r.slot_id),
          day: s(r.day),
          time: s(r.time),
          agent: s(r.agent),
        })),
      }
    case 'appointment':
      if (ui.booked !== true) return null
      return {
        kind: 'appointment',
        confirmation: s(ui.confirmation),
        purpose: s(ui.purpose),
        day: s(ui.day),
        time: s(ui.time),
        agent: s(ui.agent),
        callerName: s(ui.caller_name),
        place: s(ui.address) || s(ui.location),
        note: s(ui.note),
      }
    case 'handoff': {
      const u = isRec(ui.urgency) ? ui.urgency : {}
      const level: Urgency = u.level === 'high' || u.level === 'medium' ? u.level : 'low'
      const appt = isRec(ui.appointment) ? ui.appointment : null
      const agent = isRec(ui.assigned_agent) ? ui.assigned_agent : {}
      return {
        kind: 'handoff',
        ref: s(ui.ref),
        caller: s(ui.caller) || 'Caller',
        intentLabel: s(ui.intent_label),
        area: opt(ui.area),
        budget: opt(ui.budget),
        timelineLabel: s(ui.timeline_label),
        preApprovalLabel: s(ui.pre_approval_label),
        urgency: { level, label: s(u.label), reason: s(u.reason) },
        listings: list(ui.listings).map((r) => ({
          id: s(r.id),
          address: s(r.address),
          priceText: s(r.price_text),
          status: s(r.status),
        })),
        appointment: appt
          ? {
              confirmation: s(appt.confirmation),
              purpose: s(appt.purpose),
              day: s(appt.day),
              time: s(appt.time),
              agent: s(appt.agent),
            }
          : null,
        requestedHuman: ui.requested_human === true,
        summary: s(ui.summary),
        nextStep: s(ui.next_step),
        agent: { name: s(agent.name), role: s(agent.role) },
      }
    }
    default:
      return null
  }
}

// ---------- voice call transcript ----------

export interface Line {
  /** Realtime item id (caller) or response id (Ava); keeps lines in arrival order and dedupes. */
  key: string
  who: 'caller' | 'ava'
  text: string
  final: boolean
}

export type TranscriptEvent =
  | { type: 'caller_slot'; key: string }
  | { type: 'caller'; key: string; text: string }
  | { type: 'ava_delta'; key: string; delta: string }
  | { type: 'ava_done'; key: string; text: string }

/** Pure reducer for the two-sided live transcript. */
export function reduceTranscript(lines: readonly Line[], ev: TranscriptEvent): Line[] {
  const i = lines.findIndex((l) => l.key === ev.key)
  if (ev.type === 'caller_slot') {
    // The caller stopped speaking: hold their place now, because the speech-to-text
    // usually finishes after Ava has already started answering.
    if (i >= 0) return [...lines]
    return [...lines, { key: ev.key, who: 'caller', text: '', final: false }]
  }
  if (ev.type === 'caller') {
    const text = ev.text.trim()
    if (!text) return lines.filter((l) => l.key !== ev.key)
    const line: Line = { key: ev.key, who: 'caller', text, final: true }
    return i >= 0 ? lines.map((l, j) => (j === i ? line : l)) : [...lines, line]
  }
  if (ev.type === 'ava_delta') {
    if (i >= 0) {
      return lines.map((l, j) => (j === i ? { ...l, text: l.text + ev.delta } : l))
    }
    return [...lines, { key: ev.key, who: 'ava', text: ev.delta, final: false }]
  }
  const line: Line = { key: ev.key, who: 'ava', text: ev.text.trim(), final: true }
  if (i >= 0) return lines.map((l, j) => (j === i ? line : l))
  return line.text ? [...lines, line] : [...lines]
}

/** Maps one realtime data-channel message to a transcript event (or null). */
export function transcriptEvent(msg: unknown): TranscriptEvent | null {
  if (!isRec(msg)) return null
  const key = s(msg.item_id) || s(msg.response_id)
  if (!key) return null
  switch (msg.type) {
    case 'input_audio_buffer.committed':
      return { type: 'caller_slot', key }
    case 'conversation.item.input_audio_transcription.completed':
      return { type: 'caller', key, text: s(msg.transcript) }
    case 'response.output_audio_transcript.delta':
      return { type: 'ava_delta', key, delta: s(msg.delta) }
    case 'response.output_audio_transcript.done':
      return { type: 'ava_done', key, text: s(msg.transcript) }
    default:
      return null
  }
}

/** Plain-text transcript for summarize_call ("Caller: …" / "Ava: …"). */
export function transcriptText(lines: readonly Line[]): string {
  return lines
    .filter((l) => l.text.trim())
    .map((l) => `${l.who === 'caller' ? 'Caller' : 'Ava'}: ${l.text.trim()}`)
    .join('\n')
}

/** A function call the model asked for over the data channel. */
export interface FunctionCall {
  callId: string
  name: string
  args: Record<string, unknown>
}
export function functionCall(msg: unknown): FunctionCall | null {
  if (!isRec(msg) || msg.type !== 'response.function_call_arguments.done') return null
  const callId = s(msg.call_id)
  const name = s(msg.name)
  if (!callId || !name) return null
  let args: unknown = {}
  try {
    args = JSON.parse(s(msg.arguments) || '{}')
  } catch {
    args = {}
  }
  return { callId, name, args: isRec(args) ? args : {} }
}

export const TOOL_LABELS: Record<string, string> = {
  search_listings: 'Checking listings',
  get_listing: 'Pulling up the listing',
  check_availability: 'Checking the calendar',
  book_appointment: 'Booking (simulated)',
  create_handoff: 'Writing the agent handoff',
  summarize_call: 'Summarizing the call',
}
export const toolLabel = (name: string): string => TOOL_LABELS[name] ?? name

/** "m:ss" */
export function clock(seconds: number): string {
  const t = Math.max(0, Math.floor(seconds))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}
