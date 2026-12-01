import { describe, expect, it } from 'vitest'
import { barWidths, fmtDate, parseUi, roleTag, withRole } from './ui'

describe('ask-the-business ui', () => {
  it('builds the role tag the agent expects', () => {
    expect(roleTag('leasing_agent')).toBe('[Role: leasing_agent]')
    expect(withRole('asset_manager', 'Hi')).toBe('[Role: asset_manager] Hi')
  })

  it('formats dates and leaves other text alone', () => {
    expect(fmtDate('2026-08-01')).toBe('1 Aug 2026')
    expect(fmtDate('31 Aug 2026')).toBe('31 Aug 2026')
  })

  it('rejects unknown payloads', () => {
    expect(parseUi(null)).toBeNull()
    expect(parseUi({ kind: 'nope' })).toBeNull()
    expect(parseUi([1])).toBeNull()
  })

  it('parses a restricted card', () => {
    expect(
      parseUi({ kind: 'restricted', title: 'Risk', role: 'Leasing Agent', reason: 'x' })
    ).toEqual({ kind: 'restricted', title: 'Risk', role: 'Leasing Agent', reason: 'x' })
  })

  it('parses facts defensively and defaults bad statuses to no_evidence', () => {
    const u = parseUi({
      kind: 'facts',
      label: 'Occupancy',
      role: 'Asset Manager',
      as_of: { valid_at: '2026-08-31', known_at: '2026-11-30' },
      rows: [
        { property: 'Fable Commons', status: 'verified', display: '91.0%', corrected: true },
        { property: 'Mirage Works', status: 'weird' },
        'junk',
      ],
    })
    expect(u?.kind).toBe('facts')
    if (u?.kind !== 'facts') return
    expect(u.rows).toHaveLength(2)
    expect(u.rows[0]?.corrected).toBe(true)
    expect(u.rows[1]?.status).toBe('no_evidence')
    expect(u.as_of.notes).toEqual([])
  })

  it('parses timeline corrections', () => {
    const u = parseUi({
      kind: 'timeline',
      property: 'Fable Commons',
      label: 'Occupancy',
      numeric: true,
      points: [
        {
          valid_from: '31 Aug 2026',
          status: 'verified',
          value: 91,
          corrected_from: [{ display: '94.4%', known_at: '5 Sep 2026', fact_id: 'F-1' }],
        },
      ],
    })
    if (u?.kind !== 'timeline') throw new Error('expected timeline')
    expect(u.points[0]?.corrected_from[0]?.display).toBe('94.4%')
    expect(u.points[0]?.value).toBe(91)
  })

  it('scales bar widths between min and max', () => {
    expect(barWidths([90, 95, null, 100])).toEqual([30, 65, null, 100])
    expect(barWidths([5, 5])).toEqual([100, 100])
    expect(barWidths([null])).toEqual([null])
  })
})
