import { describe, expect, it } from 'vitest'
import { calendarUrl, readBooking } from './booking'

describe('calendarUrl', () => {
  it('prefills the visitor and carries the submission id and campaign tags', () => {
    const url = new URL(
      calendarUrl({
        name: 'Ada',
        email: 'ada@example.com',
        submissionId: 'id-1',
        last: {
          source: 'youtube',
          medium: 'video',
          campaign: 'ops',
          content: 'pkg_42',
          term: '',
          referrer: '',
          landing: '/',
          ts: '',
        },
      })
    )
    expect(url.hostname).toBe('cal.com')
    expect(url.searchParams.get('email')).toBe('ada@example.com')
    expect(url.searchParams.get('metadata[submission_id]')).toBe('id-1')
    expect(url.searchParams.get('metadata[utm_content]')).toBe('pkg_42')
    expect(url.searchParams.has('metadata[utm_term]')).toBe(false)
  })
})

describe('readBooking', () => {
  const msg = (type: string, data: unknown) => ({ originator: 'CAL', type, data })
  const ok = msg('bookingSuccessfulV2', { status: 'ACCEPTED', startTime: '2026-12-23T15:00:00Z' })
  it('accepts only a success message from Cal.com', () => {
    expect(readBooking('https://cal.com', ok)).toEqual({
      confirmed: true,
      start: '2026-12-23T15:00:00Z',
    })
    expect(readBooking('https://evil.example', ok)).toBeNull()
    expect(readBooking('https://cal.com', msg('slotsFetched', {}))).toBeNull()
    expect(readBooking('https://cal.com', 'hello')).toBeNull()
  })
  it('does not call a pending request booked', () => {
    expect(
      readBooking('https://cal.com', msg('bookingSuccessfulV2', { status: 'PENDING' }))
    ).toEqual({ confirmed: false, start: null })
  })
})
