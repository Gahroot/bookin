import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BookingFlow } from './BookingFlow'

interface Sent {
  submissionId: string
  stage: string
  phone: string
  consent: { sms: boolean; call: boolean; textVersion: string }
}

describe('BookingFlow', () => {
  const fetchMock = vi.fn<typeof fetch>()
  const reply = (body: unknown, status = 200) => {
    fetchMock.mockImplementation(() => Promise.resolve(Response.json(body, { status })))
  }
  const sent = () =>
    fetchMock.mock.calls.map(
      ([, init]) => JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as Sent
    )
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    window.sessionStorage.clear()
    Object.defineProperty(navigator, 'sendBeacon', { value: vi.fn(() => true), configurable: true })
    reply({ ok: true, qualified: true, reasons: [] })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    fetchMock.mockReset()
  })

  async function toLastStep(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByText('Can’t get clear numbers'))
    await user.type(screen.getByLabelText(/What goes wrong/), 'Month-end takes a full week')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.type(screen.getByLabelText('First name'), 'Ada')
    await user.type(screen.getByLabelText('Work email'), 'ada@example.com')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    for (const label of ['Owner or founder', '$5M to $20M', '$25,000 or more', 'Right away'])
      await user.click(screen.getByText(label))
  }

  it('saves a partial after the email, then finishes with the same id and says booked only when Cal.com does', async () => {
    const user = userEvent.setup()
    render(<BookingFlow />)
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByText('Pick the closest one')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    await toLastStep(user)
    expect(sent().map((s) => s.stage)).toEqual(['partial'])
    await user.click(screen.getByRole('button', { name: 'See my next step' }))

    const frame = await screen.findByTitle<HTMLIFrameElement>(/Schedule a 30-minute call/)
    const [partial, full] = sent()
    expect(full?.stage).toBe('qualified_form')
    expect(full?.submissionId).toBe(partial?.submissionId)
    expect(full).toMatchObject({ phone: '', consent: { sms: false, call: false } })
    expect(new URL(frame.src).searchParams.get('metadata[submission_id]')).toBe(full?.submissionId)
    expect(screen.queryByText(/booked in/)).toBeNull()

    const data = {
      originator: 'CAL',
      type: 'bookingSuccessfulV2',
      data: { status: 'ACCEPTED', startTime: '2026-12-23T15:00:00Z' },
    }
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', { data, origin: 'https://cal.com', source: window })
      )
    })
    expect(screen.queryByText(/booked in/)).toBeNull()
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data,
          origin: 'https://cal.com',
          source: frame.contentWindow,
        })
      )
    })
    expect(screen.getByText('You’re booked in, Ada.')).toBeInTheDocument()
  })

  it('gives an unqualified visitor a next step, not the calendar', async () => {
    const user = userEvent.setup()
    reply({ ok: true, qualified: false, reasons: ['budget_below_minimum'] })
    render(<BookingFlow />)
    await toLastStep(user)
    await user.click(screen.getByText('Under $10,000'))
    await user.click(screen.getByRole('button', { name: 'See my next step' }))
    expect(await screen.findByText(/isn’t the right spend yet/)).toBeInTheDocument()
    expect(screen.queryByTitle(/Schedule/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Change my answers' }))
    expect(screen.getByRole('radio', { name: 'Under $10,000' })).toBeChecked()
  })

  it('asks for a phone only when text or call is ticked; boxes are separate and start empty', async () => {
    const user = userEvent.setup()
    render(<BookingFlow />)
    await toLastStep(user)
    const sms = screen.getByRole('checkbox', { name: /text me/ })
    const call = screen.getByRole('checkbox', { name: /call me/ })
    expect(sms).not.toBeChecked()
    expect(call).not.toBeChecked()
    expect(screen.queryByLabelText('Phone number')).toBeNull()
    await user.click(sms)
    expect(call).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'See my next step' }))
    expect(screen.getByText(/Enter a phone number/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Phone number'), '555 010 0000')
    await user.click(screen.getByRole('button', { name: 'See my next step' }))
    await waitFor(() => {
      expect(sent().at(-1)).toMatchObject({
        phone: '555 010 0000',
        consent: { sms: true, call: false },
      })
    })
    expect(sent().at(-1)?.consent.textVersion).toBeTruthy()
  })

  it('shows an error and keeps the answers when nothing stored them', async () => {
    const user = userEvent.setup()
    reply({ ok: false }, 502)
    render(<BookingFlow />)
    await toLastStep(user)
    await user.click(screen.getByRole('button', { name: 'See my next step' }))
    expect(await screen.findByText(/did not save/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Owner or founder' })).toBeChecked()
    expect(screen.queryByTitle(/Schedule/)).toBeNull()
  })
})
