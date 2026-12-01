// Shapes of the `ui` payloads the front-desk engine tools stream to the page, with defensive parsers.
import { BUDGETS, TIMELINES } from '@/components/book/options'

export interface LeadSignal {
  key: string
  label: string
  value: string | null
}
export interface LeadUi {
  kind: 'lead'
  score: number
  threshold: number
  qualified: boolean
  signals: LeadSignal[]
  matches: { id: string; title: string; what: string; source: string }[]
}
export interface Slot {
  start: string
  label: string
  send: string
}
export interface SlotsUi {
  kind: 'slots'
  timeZone: string
  tzLabel: string
  calUrl: string
  days: { date: string; label: string; slots: Slot[] }[]
}
export type BookingStatus = 'booked' | 'simulated' | 'failed'
export interface BookingUi {
  kind: 'booking'
  status: BookingStatus
  message: string
  when: string | null
  name: string
  email: string
  calUrl: string
  meetingUrl: string | null
}
export type FrontDeskUi = LeadUi | SlotsUi | BookingUi

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const s = (v: unknown): string => (typeof v === 'string' ? v : '')
const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const list = (v: unknown): Rec[] => (Array.isArray(v) ? v.filter(isRec) : [])
/** Only https links to known hosts are rendered as links. */
export function safeUrl(v: unknown, hosts: readonly string[]): string | null {
  try {
    const u = new URL(s(v))
    return u.protocol === 'https:' &&
      hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))
      ? u.toString()
      : null
  } catch {
    return null
  }
}
const CAL_HOSTS = ['cal.com']
const WORK_HOSTS = ['nolangrout.com', 'github.com']
const MEET_HOSTS = ['meet.google.com', 'cal.com', 'zoom.us']

const LABELS: Record<string, string> = Object.fromEntries(
  [...BUDGETS, ...TIMELINES].map((o) => [o.value, o.label])
)
/** Turns enum values like `5k-10k` into the booking form's labels. */
export const signalText = (value: string): string => LABELS[value] ?? value

export function parseUi(ui: unknown): FrontDeskUi | null {
  if (!isRec(ui)) return null
  if (ui.kind === 'lead') {
    return {
      kind: 'lead',
      score: Math.max(0, Math.min(100, n(ui.score))),
      threshold: n(ui.threshold) || 60,
      qualified: ui.qualified === true,
      signals: list(ui.signals).map((x) => ({
        key: s(x.key),
        label: s(x.label),
        value: s(x.value) || null,
      })),
      matches: list(ui.matches).map((x) => ({
        id: s(x.id),
        title: s(x.title),
        what: s(x.what),
        source: safeUrl(x.source, WORK_HOSTS) ?? '',
      })),
    }
  }
  if (ui.kind === 'slots') {
    const calUrl = safeUrl(ui.calUrl, CAL_HOSTS)
    if (!calUrl) return null
    return {
      kind: 'slots',
      timeZone: s(ui.timeZone),
      tzLabel: s(ui.tzLabel),
      calUrl,
      days: list(ui.days).map((d) => ({
        date: s(d.date),
        label: s(d.label),
        slots: list(d.slots)
          .map((x) => ({ start: s(x.start), label: s(x.label), send: s(x.send) }))
          .filter((x) => x.label && x.send),
      })),
    }
  }
  if (ui.kind === 'booking') {
    const calUrl = safeUrl(ui.calUrl, CAL_HOSTS)
    const status = ui.status
    if (!calUrl || (status !== 'booked' && status !== 'simulated' && status !== 'failed'))
      return null
    return {
      kind: 'booking',
      status,
      message: s(ui.message),
      when: s(ui.when) || null,
      name: s(ui.name),
      email: s(ui.email),
      calUrl,
      meetingUrl: safeUrl(ui.meetingUrl, MEET_HOSTS),
    }
  }
  return null
}
