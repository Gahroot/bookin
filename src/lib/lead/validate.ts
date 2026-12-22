import type { Attribution, Touch } from '@/lib/analytics/attribution'

export interface Consent {
  sms: boolean
  call: boolean
  textVersion: string
  collectedAt: string
}

/** What the engine stores. It decides who qualifies and delivers the inquiry to the CRM. */
export interface Lead {
  submissionId: string
  stage: 'qualified_form' | 'partial'
  firstName: string
  lastName: string
  email: string
  phone: string
  businessType: string
  revenue: string
  projectType: string
  timeline: string
  budget: string
  role: string
  companyName: string
  projectDetails: string
  consent: Consent
  attribution: Attribution | null
  page: string
  test: boolean
}

export type LeadResult =
  | { kind: 'lead'; lead: Lead }
  | { kind: 'spam' }
  | { kind: 'invalid'; field: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function clip(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

function record(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {}
}

function touch(v: unknown): Touch | null {
  if (typeof v !== 'object' || v === null) return null
  const r = record(v)
  return {
    source: clip(r.source, 120),
    medium: clip(r.medium, 120),
    campaign: clip(r.campaign, 120),
    content: clip(r.content, 120),
    term: clip(r.term, 120),
    referrer: clip(r.referrer, 300),
    landing: clip(r.landing, 300),
    ts: clip(r.ts, 40),
  }
}

export function isEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
}

export function isPhone(v: string): boolean {
  return v.replace(/\D/g, '').length >= 7
}

export function validateLead(body: unknown): LeadResult {
  if (typeof body !== 'object' || body === null) return { kind: 'invalid', field: 'body' }
  const b = record(body)
  if (clip(b.website, 200) !== '') return { kind: 'spam' }
  const submissionId = clip(b.submissionId, 40).toLowerCase()
  if (!UUID.test(submissionId)) return { kind: 'invalid', field: 'submissionId' }
  if (b.stage !== 'partial' && b.stage !== 'qualified_form')
    return { kind: 'invalid', field: 'stage' }
  const firstName = clip(b.firstName, 80)
  if (!firstName) return { kind: 'invalid', field: 'firstName' }
  const email = clip(b.email, 200)
  if (!isEmail(email)) return { kind: 'invalid', field: 'email' }
  if (b.stage === 'qualified_form' && !clip(b.budget, 60))
    return { kind: 'invalid', field: 'budget' }
  const phone = clip(b.phone, 40)
  const c = record(b.consent)
  const wantsContact = c.sms === true || c.call === true
  if ((phone || wantsContact) && !isPhone(phone)) return { kind: 'invalid', field: 'phone' }
  const a = record(b.attribution)
  const first = touch(a.first)
  const last = touch(a.last)
  return {
    kind: 'lead',
    lead: {
      submissionId,
      stage: b.stage,
      firstName,
      lastName: clip(b.lastName, 80),
      email,
      phone,
      businessType: clip(b.businessType, 60),
      revenue: clip(b.revenue, 60),
      projectType: clip(b.projectType, 60),
      timeline: clip(b.timeline, 60),
      budget: clip(b.budget, 60),
      role: clip(b.role, 40),
      companyName: clip(b.companyName, 160),
      projectDetails: clip(b.projectDetails, 4000),
      consent: {
        sms: c.sms === true,
        call: c.call === true,
        textVersion: clip(c.textVersion, 60),
        collectedAt: clip(c.collectedAt, 40),
      },
      attribution: first && last ? { first, last } : null,
      page: clip(b.page, 300) || '/book',
      test: b.test === true,
    },
  }
}
