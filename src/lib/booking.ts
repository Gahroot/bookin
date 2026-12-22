import type { Touch } from '@/lib/analytics/attribution'
import { CAL_URL } from '@/lib/site'

const CAL_ORIGINS = new Set(['https://cal.com', 'https://app.cal.com'])

/** Calendar with name and email filled in, plus the metadata the CRM uses to match the booking. */
export function calendarUrl(who: {
  name: string
  email: string
  submissionId: string
  last: Touch | null
}): string {
  const url = new URL(CAL_URL)
  url.searchParams.set('name', who.name)
  url.searchParams.set('email', who.email)
  url.searchParams.set('metadata[submission_id]', who.submissionId)
  const { last } = who
  if (last) {
    for (const [key, value] of [
      ['utm_source', last.source],
      ['utm_medium', last.medium],
      ['utm_campaign', last.campaign],
      ['utm_content', last.content],
      ['utm_term', last.term],
    ] as const) {
      if (value) url.searchParams.set(`metadata[${key}]`, value)
    }
  }
  return url.toString()
}

export interface Booking {
  /** False when Cal.com took the request but the host still has to accept it. */
  confirmed: boolean
  start: string | null
}

/** Reads Cal.com's own "booking succeeded" message. Returns null for everything else. */
export function readBooking(origin: string, message: unknown): Booking | null {
  if (!CAL_ORIGINS.has(origin) || typeof message !== 'object' || message === null) return null
  const { originator, type, data } = message as Record<string, unknown>
  if (originator !== 'CAL' || typeof data !== 'object' || data === null) return null
  const d = data as Record<string, unknown>
  if (type === 'bookingSuccessfulV2') {
    const start = typeof d.startTime === 'string' ? d.startTime : null
    return { confirmed: d.status === 'ACCEPTED', start }
  }
  if (type === 'bookingSuccessful' && d.confirmed === true) {
    return { confirmed: true, start: typeof d.date === 'string' ? d.date : null }
  }
  return null
}
