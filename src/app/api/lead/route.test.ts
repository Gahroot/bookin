import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const touch = {
  source: 'youtube',
  medium: 'video',
  campaign: 'ops-build',
  content: 'pkg_42',
  term: 'ai ops',
  referrer: 'www.youtube.com',
  landing: '/',
  ts: '2026-12-20T10:00:00.000Z',
}
const valid = {
  submissionId: '3f8a4c1e-5b7d-4f2a-9c3e-1a2b3c4d5e6f',
  stage: 'qualified_form',
  firstName: 'Ada',
  email: 'ada@example.com',
  projectType: 'data-platform',
  projectDetails: 'Month-end reporting takes a week',
  role: 'owner',
  revenue: '5m-20m',
  timeline: 'asap',
  budget: '25k+',
  website: '',
  consent: { sms: false, call: false, textVersion: 'v1', collectedAt: '2026-12-22T10:00:00.000Z' },
  attribution: { first: touch, last: { ...touch, content: 'pkg_43' } },
  page: '/book',
}

const req = (body: unknown) =>
  new Request('http://localhost/api/lead', { method: 'POST', body: JSON.stringify(body) })
const stored = () => Response.json({ ok: true, stored: true, qualified: true, reasons: [] })

describe('POST /api/lead', () => {
  const fetchMock = vi.fn<typeof fetch>()
  const logs = vi.fn()
  async function post(body: unknown) {
    const { POST } = await import('./route')
    const res = await POST(req(body))
    return { status: res.status, body: (await res.json()) as Record<string, unknown> }
  }
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation(() => Promise.resolve(stored()))
    for (const k of ['log', 'warn', 'error'] as const) vi.spyOn(console, k).mockImplementation(logs)
    vi.stubEnv('ENGINE_URL', 'https://engine.example.com/')
    vi.stubEnv('SITE_INGEST_SECRET', 'ingest-secret')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    fetchMock.mockReset()
    logs.mockReset()
  })

  it('stores once in the engine, with full attribution and consent', async () => {
    expect(await post(valid)).toEqual({
      status: 200,
      body: { ok: true, qualified: true, reasons: [] },
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('https://engine.example.com/api/lead')
    expect(init?.headers).toMatchObject({ 'x-site-secret': 'ingest-secret' })
    const sent = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as typeof valid
    expect(sent.attribution.first).toEqual(touch)
    expect(sent.attribution.last.content).toBe('pkg_43')
    expect(sent.consent).toEqual(valid.consent)
  })

  it('never claims success when nothing stored it, and logs no personal details', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(Response.json({}, { status: 500 })))
    expect((await post(valid)).status).toBe(502)
    fetchMock.mockImplementation(() => Promise.resolve(Response.json({ ok: true })))
    expect((await post(valid)).status).toBe(502)
    fetchMock.mockRejectedValue(new Error('down'))
    expect((await post(valid)).status).toBe(502)
    const logged = JSON.stringify(logs.mock.calls)
    expect(logged).not.toContain('ada@example.com')
    expect(logged).not.toContain('ingest-secret')
  })

  it('retries once with the same submission id', async () => {
    fetchMock.mockRejectedValueOnce(new Error('blip'))
    expect((await post(valid)).status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('fails honestly when the engine is not configured: there is no default destination', async () => {
    vi.stubEnv('ENGINE_URL', '')
    expect((await post(valid)).status).toBe(503)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects the honeypot without claiming success', async () => {
    const res = await post({ ...valid, website: 'http://spam' })
    expect(res.status).toBe(422)
    expect(res.body.ok).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['email', { email: 'nope' }],
    ['submissionId', { submissionId: 'x' }],
    ['stage', { stage: 'other' }],
    ['phone', { consent: { sms: true, call: false } }],
  ])('rejects invalid %s', async (field, patch) => {
    expect(await post({ ...valid, ...patch })).toEqual({
      status: 400,
      body: { ok: false, error: 'invalid', field },
    })
  })
})
