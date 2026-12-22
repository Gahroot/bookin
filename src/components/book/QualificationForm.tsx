'use client'

import Link from 'next/link'
import { flushSync } from 'react-dom'
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { CONSENT_TEXT } from '@/lib/lead/consent'
import { isEmail, isPhone } from '@/lib/lead/validate'
import { OWNER_EMAIL } from '@/lib/site'
import { BUDGETS, PROBLEMS, REVENUES, ROLES, TIMELINES, type Option } from './options'

export interface QualificationData {
  projectType: string
  projectDetails: string
  firstName: string
  lastName: string
  email: string
  companyName: string
  role: string
  revenue: string
  budget: string
  timeline: string
  phone: string
  sms: boolean
  call: boolean
}

type Field = Exclude<keyof QualificationData, 'sms' | 'call'>
type Errors = Partial<Record<Field, string>>

const TITLES = ['What’s costing you the most?', 'Who am I talking to?', 'Is this a fit?'] as const
const LAST = TITLES.length - 1
/** Same minimum as the engine's "real problem" rule. */
const MIN_PROBLEM = 15

export const EMPTY: QualificationData = {
  projectType: '',
  projectDetails: '',
  firstName: '',
  lastName: '',
  email: '',
  companyName: '',
  role: '',
  revenue: '',
  budget: '',
  timeline: '',
  phone: '',
  sms: false,
  call: false,
}

export function validateStep(step: number, d: QualificationData): Errors {
  const e: Errors = {}
  if (step === 0) {
    if (!d.projectType) e.projectType = 'Pick the closest one'
    if (d.projectDetails.trim().length < MIN_PROBLEM)
      e.projectDetails = 'Add a sentence about what goes wrong'
  } else if (step === 1) {
    if (!d.firstName.trim()) e.firstName = 'First name is required'
    if (!d.email.trim()) e.email = 'Email is required'
    else if (!isEmail(d.email.trim())) e.email = 'Enter a valid email'
  } else {
    if (!d.role) e.role = 'Pick one'
    if (!d.revenue) e.revenue = 'Pick one'
    if (!d.budget) e.budget = 'Pick one'
    if (!d.timeline) e.timeline = 'Pick one'
    if ((d.sms || d.call) && !isPhone(d.phone))
      e.phone = 'Enter a phone number, or untick text and call'
  }
  return e
}

export function QualificationForm({
  onSubmit,
  onPartial,
  onStart,
  initial = EMPTY,
  initialStep = 0,
}: {
  onSubmit: (data: QualificationData, honeypot: string) => Promise<boolean>
  onPartial: (data: QualificationData, honeypot: string) => void
  onStart?: () => void
  initial?: QualificationData
  initialStep?: number
}) {
  const [step, setStep] = useState(initialStep)
  const [data, setData] = useState<QualificationData>(initial)
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [failed, setFailed] = useState(false)
  const started = useRef(initial !== EMPTY)
  const form = useRef<HTMLFormElement>(null)
  const honeypot = useRef<HTMLInputElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const uid = useId()

  function change(patch: Partial<QualificationData>) {
    if (!started.current) {
      started.current = true
      onStart?.()
    }
    setData((d) => ({ ...d, ...patch }))
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))))
  }
  function go(to: number) {
    // Focus in the same tick: a later focus would steal it from someone already typing.
    flushSync(() => {
      setStep(to)
    })
    headingRef.current?.focus()
  }

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault()
    const e = validateStep(step, data)
    flushSync(() => {
      setErrors(e)
    })
    if (Object.keys(e).length > 0) {
      form.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"] input')
        ?.focus()
      return
    }
    const trap = honeypot.current?.value ?? ''
    if (step < LAST) {
      // From here on the visitor has seen the notice next to the email field.
      if (step === 1) onPartial(data, trap)
      go(step + 1)
      return
    }
    setSubmitting(true)
    setFailed(false)
    const ok = await onSubmit(data, trap)
    setSubmitting(false)
    if (!ok) setFailed(true)
  }

  const field = { uid, data, errors, change }

  return (
    <form
      ref={form}
      onSubmit={(e) => void handleSubmit(e)}
      noValidate
      aria-labelledby={`${uid}-title`}
    >
      <div className="flex min-h-9 items-center justify-between text-sm text-ink-muted">
        <span>
          Step {step + 1} of {TITLES.length}
        </span>
        {step > 0 && (
          <button
            type="button"
            className="rounded-full px-3 py-1.5 font-medium text-ink hover:bg-[var(--glass-hover)]"
            onClick={() => {
              go(step - 1)
            }}
          >
            ← Back
          </button>
        )}
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
        <div
          className="h-full rounded-full bg-action transition-[width] duration-300"
          style={{ width: `${((step + 1) / TITLES.length) * 100}%` }}
        />
      </div>
      <h2
        id={`${uid}-title`}
        ref={headingRef}
        tabIndex={-1}
        className="mt-6 text-2xl font-semibold outline-none"
      >
        {TITLES[step]}
      </h2>

      {/* Honeypot: hidden from people and assistive tech; bots fill it. The name avoids browser autofill. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Leave this empty
          <input ref={honeypot} name="ng_extra" type="text" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {step === 0 && (
        <div className="mt-5 space-y-6">
          <Choice {...field} name="projectType" legend="Closest match" options={PROBLEMS} />
          <div>
            <label htmlFor={`${uid}-projectDetails`} className="font-medium">
              What goes wrong, and what does it cost you?
            </label>
            <textarea
              id={`${uid}-projectDetails`}
              rows={3}
              maxLength={4000}
              placeholder="Example: month-end reports take two people a full week"
              value={data.projectDetails}
              aria-invalid={errors.projectDetails ? true : undefined}
              aria-describedby={errors.projectDetails ? `${uid}-projectDetails-err` : undefined}
              onChange={(e) => {
                change({ projectDetails: e.target.value })
              }}
              className="mt-1.5 w-full rounded-[var(--radius-control)] border border-control-line bg-surface px-3 py-2.5"
            />
            <FieldError id={`${uid}-projectDetails-err`} text={errors.projectDetails} />
          </div>
        </div>
      )}

      {step === 1 && (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <TextField {...field} name="firstName" label="First name" autoComplete="given-name" />
            <TextField
              {...field}
              name="lastName"
              label="Last name (optional)"
              autoComplete="family-name"
            />
            <TextField
              {...field}
              name="email"
              label="Work email"
              type="email"
              autoComplete="email"
            />
            <TextField
              {...field}
              name="companyName"
              label="Company (optional)"
              autoComplete="organization"
            />
          </div>
          <p className="mt-4 text-sm text-ink-muted">
            When you continue, I save what you’ve entered so far so I can reply by email, even if
            you don’t finish. See the{' '}
            <Link href="/privacy" className="text-action underline underline-offset-4">
              privacy policy
            </Link>
            .
          </p>
        </>
      )}

      {step === 2 && (
        <div className="mt-5 space-y-6">
          <Choice {...field} name="role" legend="Your role" options={ROLES} />
          <Choice {...field} name="revenue" legend="Yearly revenue" options={REVENUES} />
          <Choice {...field} name="budget" legend="Budget to fix it" options={BUDGETS} />
          <Choice {...field} name="timeline" legend="When you want it fixed" options={TIMELINES} />
          <fieldset className="border-t border-line pt-5">
            <legend className="float-left w-full font-medium">
              Want a text or call as well? (optional)
            </legend>
            <p className="clear-left pt-1 text-sm text-ink-muted">
              I reply by email either way. {CONSENT_TEXT.note}
            </p>
            <div className="mt-3 space-y-3">
              {(['sms', 'call'] as const).map((k) => (
                <label key={k} className="flex min-h-11 cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={data[k]}
                    onChange={(e) => {
                      change({ [k]: e.target.checked, phone: data.phone })
                    }}
                    className="mt-0.5 size-5 shrink-0 accent-[var(--action)]"
                  />
                  <span className="text-sm">{CONSENT_TEXT[k]}</span>
                </label>
              ))}
            </div>
            {(data.sms || data.call) && (
              <div className="mt-4 max-w-xs">
                <TextField
                  {...field}
                  name="phone"
                  label="Phone number"
                  type="tel"
                  autoComplete="tel"
                />
              </div>
            )}
          </fieldset>
        </div>
      )}

      {failed && (
        <p role="alert" className="mt-4 text-sm text-danger">
          Your answers did not save. Please try again, or email{' '}
          <a href={`mailto:${OWNER_EMAIL}`} className="underline">
            {OWNER_EMAIL}
          </a>
          .
        </p>
      )}
      <div className="mt-6 flex justify-end">
        <button
          type="submit"
          className="btn btn-primary max-sm:w-full max-sm:justify-center"
          disabled={submitting}
        >
          {step < LAST ? 'Continue' : submitting ? 'Saving…' : 'See my next step'}
        </button>
      </div>
    </form>
  )
}

interface FieldProps {
  uid: string
  data: QualificationData
  errors: Errors
  change: (patch: Partial<QualificationData>) => void
}

function FieldError({ id, text }: { id: string; text: ReactNode }) {
  if (!text) return null
  return (
    <p id={id} role="alert" className="mt-1.5 text-sm text-danger">
      {text}
    </p>
  )
}

function Choice({
  uid,
  data,
  errors,
  change,
  name,
  legend,
  hint,
  options,
}: FieldProps & {
  name: 'projectType' | 'role' | 'revenue' | 'budget' | 'timeline'
  legend: string
  hint?: string
  options: Option[]
}) {
  const id = `${uid}-${name}`
  const err = errors[name]
  return (
    <fieldset
      data-invalid={err ? true : undefined}
      aria-describedby={[hint && `${id}-hint`, err && `${id}-err`].filter(Boolean).join(' ')}
    >
      <legend className="font-medium">{legend}</legend>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-ink-muted">
          {hint}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => {
          const checked = data[name] === o.value
          return (
            <label
              key={o.value}
              className={`flex min-h-11 cursor-pointer items-center rounded-[var(--radius-control)] border px-4 py-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-[var(--focus)] ${
                checked
                  ? 'border-action bg-[var(--glass-selected)] shadow-[var(--glass-rim-small)]'
                  : 'border-control-line bg-surface hover:border-line-strong'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={checked}
                onChange={() => {
                  change({ [name]: o.value })
                }}
                className="sr-only"
              />
              {o.label}
            </label>
          )
        })}
      </div>
      <FieldError id={`${id}-err`} text={err} />
    </fieldset>
  )
}

function TextField({
  uid,
  data,
  errors,
  change,
  name,
  label,
  type = 'text',
  autoComplete,
}: FieldProps & {
  name: 'firstName' | 'lastName' | 'email' | 'companyName' | 'phone'
  label: string
  type?: string
  autoComplete: string
}) {
  const id = `${uid}-${name}`
  const err = errors[name]
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        value={data[name]}
        aria-invalid={err ? true : undefined}
        aria-describedby={err ? `${id}-err` : undefined}
        onChange={(e) => {
          change({ [name]: e.target.value })
        }}
        className="mt-1.5 min-h-11 w-full rounded-[var(--radius-control)] border border-control-line bg-surface px-3"
      />
      <FieldError id={`${id}-err`} text={err} />
    </div>
  )
}
