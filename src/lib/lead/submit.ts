import { validateLead, type Lead } from './validate'

export type SubmitResult =
  | { status: 200; body: { ok: true; qualified: boolean; reasons: string[] } }
  | { status: 400 | 422 | 502 | 503; body: { ok: false; error: string; field?: string } }

/** The engine answers `stored: true` only after its database has the inquiry. Anything else is a failure. */
async function store(engine: string, secret: string, lead: Lead): Promise<SubmitResult | null> {
  try {
    const res = await fetch(`${engine}/api/lead`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-site-secret': secret },
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    })
    const body = (await res.json()) as { stored?: unknown; qualified?: unknown; reasons?: unknown }
    if (res.status === 400) return { status: 400, body: { ok: false, error: 'invalid' } }
    if (!res.ok || body.stored !== true) return null
    return {
      status: 200,
      body: {
        ok: true,
        qualified: body.qualified === true,
        reasons: Array.isArray(body.reasons)
          ? body.reasons.filter((r): r is string => typeof r === 'string')
          : [],
      },
    }
  } catch {
    return null
  }
}

export async function submitInquiry(input: unknown): Promise<SubmitResult> {
  const result = validateLead(input)
  // Never a fake success: a person whose browser filled the hidden field must see that it did not send.
  if (result.kind === 'spam') return { status: 422, body: { ok: false, error: 'rejected' } }
  if (result.kind === 'invalid')
    return { status: 400, body: { ok: false, error: 'invalid', field: result.field } }
  const engine = process.env.ENGINE_URL?.replace(/\/+$/, '')
  const secret = process.env.SITE_INGEST_SECRET
  // Log outcomes only: never personal details, URLs or secrets.
  if (!engine || !secret) {
    console.error('[lead] ENGINE_URL or SITE_INGEST_SECRET is not set: inquiry not stored')
    return { status: 503, body: { ok: false, error: 'not_configured' } }
  }
  // Safe to repeat: the engine keeps one inquiry per submissionId.
  const stored =
    (await store(engine, secret, result.lead)) ?? (await store(engine, secret, result.lead))
  if (stored) return stored
  console.error('[lead] engine did not store the inquiry')
  return { status: 502, body: { ok: false, error: 'not_stored' } }
}
