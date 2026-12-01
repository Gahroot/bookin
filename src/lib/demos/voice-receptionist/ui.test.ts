import { describe, expect, it } from 'vitest'
import {
  clock,
  functionCall,
  parseUi,
  reduceTranscript,
  transcriptEvent,
  transcriptText,
  type Line,
} from './ui'

describe('parseUi', () => {
  it('parses listing cards and drops malformed entries', () => {
    const ui = parseUi({
      kind: 'listings',
      exact: true,
      listings: [
        { id: 'HL-101', address: '14 Linden Court', price_text: '$649,000', beds: 3, baths: 2 },
        'junk',
        { id: 'x' },
      ],
    })
    expect(ui?.kind).toBe('listings')
    if (ui?.kind !== 'listings') throw new Error('expected listings')
    expect(ui.listings).toHaveLength(1)
    expect(ui.listings[0]?.priceText).toBe('$649,000')
  })

  it('parses a handoff with defaults for missing fields', () => {
    const ui = parseUi({
      kind: 'handoff',
      ref: 'LEAD-ABC',
      urgency: { level: 'nope', label: 'Add to nurture follow-up' },
      assigned_agent: { name: 'Priya Shah', role: 'Listing specialist' },
      appointment: null,
      summary: 'Wants to sell.',
    })
    if (ui?.kind !== 'handoff') throw new Error('expected handoff')
    expect(ui.urgency.level).toBe('low')
    expect(ui.agent.name).toBe('Priya Shah')
    expect(ui.appointment).toBeNull()
    expect(ui.caller).toBe('Caller')
  })

  it('ignores failed bookings and unknown kinds', () => {
    expect(parseUi({ kind: 'appointment', booked: false })).toBeNull()
    expect(parseUi({ kind: 'other' })).toBeNull()
    expect(parseUi(null)).toBeNull()
  })
})

describe('transcript', () => {
  it('streams Ava deltas, finalizes them and adds caller lines in order', () => {
    let lines: Line[] = []
    const feed = (m: unknown) => {
      const ev = transcriptEvent(m)
      if (ev) lines = reduceTranscript(lines, ev)
    }
    feed({ type: 'response.output_audio_transcript.delta', item_id: 'a1', delta: 'Thanks for ' })
    feed({ type: 'response.output_audio_transcript.delta', item_id: 'a1', delta: 'calling' })
    expect(lines).toEqual([{ key: 'a1', who: 'ava', text: 'Thanks for calling', final: false }])
    feed({
      type: 'response.output_audio_transcript.done',
      item_id: 'a1',
      transcript: 'Thanks for calling.',
    })
    feed({
      type: 'conversation.item.input_audio_transcription.completed',
      item_id: 'c1',
      transcript: ' Any condos? ',
    })
    feed({ type: 'session.created' })
    expect(lines.map((l) => [l.who, l.text, l.final])).toEqual([
      ['ava', 'Thanks for calling.', true],
      ['caller', 'Any condos?', true],
    ])
    expect(transcriptText(lines)).toBe('Ava: Thanks for calling.\nCaller: Any condos?')
  })
})

describe('functionCall', () => {
  it('parses arguments and tolerates bad JSON', () => {
    expect(
      functionCall({
        type: 'response.function_call_arguments.done',
        call_id: 'c',
        name: 'get_listing',
        arguments: '{"listing_id":"HL-102"}',
      })
    ).toEqual({ callId: 'c', name: 'get_listing', args: { listing_id: 'HL-102' } })
    expect(
      functionCall({
        type: 'response.function_call_arguments.done',
        call_id: 'c',
        name: 'x',
        arguments: '{',
      })
    ).toEqual({ callId: 'c', name: 'x', args: {} })
    expect(functionCall({ type: 'other' })).toBeNull()
  })
})

it('formats the call clock', () => {
  expect(clock(299.4)).toBe('4:59')
  expect(clock(-3)).toBe('0:00')
})

describe('transcript order', () => {
  it('keeps the caller line before Ava’s reply even when transcription arrives late', () => {
    const msgs = [
      { type: 'input_audio_buffer.committed', item_id: 'u1' },
      { type: 'response.output_audio_transcript.delta', item_id: 'a1', delta: 'Got it.' },
      {
        type: 'conversation.item.input_audio_transcription.completed',
        item_id: 'u1',
        transcript: 'I want to sell.',
      },
      { type: 'response.output_audio_transcript.done', item_id: 'a1', transcript: 'Got it.' },
      { type: 'input_audio_buffer.committed', item_id: 'u2' },
      {
        type: 'conversation.item.input_audio_transcription.completed',
        item_id: 'u2',
        transcript: ' ',
      },
    ]
    let lines: Line[] = []
    for (const m of msgs) {
      const ev = transcriptEvent(m)
      if (ev) lines = reduceTranscript(lines, ev)
    }
    expect(lines.map((l) => `${l.who}:${l.text}`)).toEqual([
      'caller:I want to sell.',
      'ava:Got it.',
    ])
  })
})
