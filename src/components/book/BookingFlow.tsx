'use client'

import { useEffect, useRef, useState } from 'react'
import { readAttribution, type Attribution } from '@/lib/analytics/attribution'
import { track } from '@/lib/analytics/track'
import { calendarUrl, readBooking, type Booking } from '@/lib/booking'
import { CONSENT_VERSION } from '@/lib/lead/consent'
import { OWNER_EMAIL } from '@/lib/site'
import { NextStep } from './NextStep'
import { EMPTY, QualificationForm, type QualificationData } from './QualificationForm'

type Stage = 'partial' | 'qualified_form'
interface Outcome {
  data: QualificationData
  qualified: boolean
  reasons: string[]
  calendar: string
}

function attribution(): Attribution | null {
  try {
    return readAttribution(window.localStorage)
  } catch {
    return null
  }
}

/** One id per form session, kept through a reload so the same person never becomes two inquiries. */
const ID_KEY = 'ng_submission'
function submissionId(): string {
  try {
    const known = window.sessionStorage.getItem(ID_KEY)
    if (known) return known
    const id = crypto.randomUUID()
    window.sessionStorage.setItem(ID_KEY, id)
    return id
  } catch {
    return crypto.randomUUID()
  }
}

async function send(
  id: string,
  stage: Stage,
  data: QualificationData,
  website: string
): Promise<{ qualified: boolean; reasons: string[] } | null> {
  const { sms, call, phone, ...answers } = data
  const wantsContact = sms || call
  try {
    const res = await fetch('/api/lead', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // A partial save outlives the page if the visitor leaves right after it.
      keepalive: stage === 'partial',
      body: JSON.stringify({
        ...answers,
        phone: wantsContact ? phone : '',
        submissionId: id,
        stage,
        website,
        consent: {
          sms,
          call,
          textVersion: CONSENT_VERSION,
          collectedAt: new Date().toISOString(),
        },
        attribution: attribution(),
        page: window.location.pathname,
      }),
    })
    if (!res.ok) return null
    const body = (await res.json()) as { ok?: boolean; qualified?: boolean; reasons?: string[] }
    return body.ok ? { qualified: body.qualified === true, reasons: body.reasons ?? [] } : null
  } catch {
    return null
  }
}

export function BookingFlow() {
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [editing, setEditing] = useState(false)
  const id = useRef('')
  const getId = () => (id.current ||= submissionId())

  if (outcome && !editing) {
    return outcome.qualified ? (
      <Calendar firstName={outcome.data.firstName} src={outcome.calendar} />
    ) : (
      <NextStep
        firstName={outcome.data.firstName}
        reasons={outcome.reasons}
        onChange={() => {
          setEditing(true)
        }}
      />
    )
  }

  return (
    <div className="surface-card rounded-[var(--radius-card)] p-6 sm:p-10">
      <QualificationForm
        initial={outcome?.data ?? EMPTY}
        initialStep={outcome ? 2 : 0}
        onStart={() => {
          track('form_start', { source: 'book' })
        }}
        onPartial={(data, website) => {
          // Not awaited: the final submit saves everything again, so a failure here costs nothing.
          void send(getId(), 'partial', data, website).then((ok) => {
            if (ok) track('form_partial', { source: 'book' })
          })
        }}
        onSubmit={async (data, website) => {
          const submission = getId()
          const result = await send(submission, 'qualified_form', data, website)
          if (!result) return false
          if (!outcome) track('form_complete', { source: 'book' })
          if (result.qualified && !outcome?.qualified) track('form_qualified', { source: 'book' })
          setOutcome({
            data,
            ...result,
            calendar: calendarUrl({
              name: `${data.firstName} ${data.lastName}`.trim(),
              email: data.email.trim(),
              submissionId: submission,
              last: attribution()?.last ?? null,
            }),
          })
          setEditing(false)
          return true
        }}
      />
    </div>
  )
}

function Calendar({ firstName, src }: { firstName: string; src: string }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const counted = useRef(false)
  const [booking, setBooking] = useState<Booking | null>(null)

  useEffect(() => {
    heading.current?.focus()
    function onMessage(e: MessageEvent) {
      if (!frame.current || e.source !== frame.current.contentWindow) return
      const next = readBooking(e.origin, e.data)
      if (!next) return
      setBooking(next)
      if (!counted.current) {
        counted.current = true
        track('booking_complete', { source: 'book' })
        try {
          window.sessionStorage.removeItem(ID_KEY)
        } catch {
          // Storage blocked: nothing to clear.
        }
      }
      heading.current?.focus()
    }
    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('message', onMessage)
    }
  }, [])

  const when = booking?.start ? new Date(booking.start) : null
  const time =
    when && !Number.isNaN(when.getTime())
      ? when.toLocaleString([], { dateStyle: 'full', timeStyle: 'short' })
      : ''

  return (
    <div>
      <div className="glass rounded-[var(--radius-region)] p-6" role="status">
        <p className="eyebrow">
          {booking ? (booking.confirmed ? 'Booked' : 'Waiting for approval') : 'Last step'}
        </p>
        <h2 className="mt-2 text-2xl font-semibold outline-none" tabIndex={-1} ref={heading}>
          {booking
            ? booking.confirmed
              ? `You’re booked in, ${firstName}.`
              : `Your request is in, ${firstName}.`
            : `This looks like a fit, ${firstName}. Pick a time.`}
        </h2>
        <p className="mt-2 text-ink-muted">
          {booking
            ? `${time ? `${time}. ` : ''}${
                booking.confirmed
                  ? 'Cal.com is emailing your invite. Bring one real example of the problem.'
                  : 'I still have to accept this time. Cal.com emails you when I do.'
              }`
            : 'Nothing is booked until you choose a time and Cal.com confirms it.'}{' '}
          Questions?{' '}
          <a href={`mailto:${OWNER_EMAIL}`} className="text-action">
            {OWNER_EMAIL}
          </a>
        </p>
      </div>
      <div className="surface-card mt-6 overflow-hidden rounded-[var(--radius-card)]">
        <iframe
          ref={frame}
          src={src}
          title="Schedule a 30-minute call with Nolan Grout"
          className="block h-[720px] w-full border-0"
        />
      </div>
      {!booking && (
        <p className="mt-3 px-1 text-sm text-ink-muted">
          Calendar not loading?{' '}
          <a href={src} target="_blank" rel="noopener" className="text-action">
            Open it on Cal.com
          </a>
        </p>
      )}
    </div>
  )
}
