import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { LIBRARY, RECORDED, SUGGESTIONS, asUi, documentFile, shortDate, toRecorded } from '.'
import siteJson from './library.json'
import { toSiteIndex, type EngineLibrary } from './site-index'

const enginePath = path.resolve(
  __dirname,
  '../../../../engine/src/demos/meeting-memory/library.json'
)
const engine = JSON.parse(readFileSync(enginePath, 'utf8')) as EngineLibrary

describe('meeting-memory library', () => {
  it('site index matches the engine library (regenerate library.json with toSiteIndex if this fails)', () => {
    expect(siteJson).toEqual(toSiteIndex(engine))
  })

  it('covers about six weeks with every meeting type', () => {
    expect(LIBRARY.meetings.length).toBeGreaterThanOrEqual(10)
    expect(new Set(LIBRARY.meetings.map((m) => m.kind))).toEqual(
      new Set(['client', 'internal', 'sales', 'vendor'])
    )
    expect(shortDate('2026-11-05')).toBe('5 Nov')
  })

  it('recorded runs replay real tool calls and text', () => {
    expect(RECORDED.length).toBeGreaterThanOrEqual(SUGGESTIONS.length - 1)
    for (const turn of RECORDED) {
      expect(turn.events.some((e) => e.event === 'tool_call')).toBe(true)
      expect(turn.events.some((e) => e.event === 'text')).toBe(true)
    }
    expect(toRecorded([{ message: 'x', events: [{ event: 'bogus', data: {} }] }])).toEqual([
      { message: 'x', events: [] },
    ])
    expect(toRecorded('nope')).toEqual([])
  })
})

describe('meeting-memory ui', () => {
  it('accepts known payloads and rejects stray shapes', () => {
    expect(asUi({ kind: 'actions', title: 't', asOf: 'x', items: [] })?.kind).toBe('actions')
    expect(asUi({ kind: 'actions', items: 'no' })).toBeNull()
    expect(asUi({ kind: 'other', items: [] })).toBeNull()
    expect(asUi(null)).toBeNull()
  })

  it('exports a document with numbered sources', () => {
    const file = documentFile({
      title: 'Recap',
      format: 'email',
      body: 'Booking moves to 7 Dec [1].',
      sources: [
        {
          n: 1,
          ref: 'harbor-checkin-1112@01:30',
          meeting: 'Harbor Dental check-in',
          date: '12 Nov 2026',
          t: '01:30',
          speaker: 'Maria Chen',
          quote: 'Online booking will go live December 7th instead.',
        },
      ],
    })
    expect(file).toMatch(/^Subject: Recap\n\nBooking moves to 7 Dec \[1\]\./)
    expect(file).toContain('1. Harbor Dental check-in, 12 Nov 2026, 01:30, Maria Chen:')
  })
})
