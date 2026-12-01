import { describe, expect, it } from 'vitest'
import { RECORDED } from './recorded'
import { SAMPLE_EMAILS } from './samples'
import { decisionTone, parseUi } from './ui'

const uis = (i: number) =>
  (RECORDED[i]?.events ?? []).flatMap((e) => (e.event === 'ui' ? [e.data.ui] : []))

describe('credit desk ui payloads', () => {
  it('rejects anything that is not a known card', () => {
    expect(parseUi(null)).toBeNull()
    expect(parseUi([])).toBeNull()
    expect(parseUi({ type: 'script', html: '<b>' })).toBeNull()
  })

  it('fills safe defaults for malformed fields', () => {
    const ui = parseUi({ type: 'screen', rules: [{ id: 'P1', status: 'weird', actual: 5 }, 'x'] })
    expect(ui).toMatchObject({
      type: 'screen',
      rules: [{ id: 'P1', status: 'n_a', actual: '' }],
      counts: { pass: 0, fail: 0, missing: 0 },
    })
  })

  it('maps engine decisions to tones', () => {
    expect(decisionTone('approve')).toBe('ok')
    expect(decisionTone('approve_with_conditions')).toBe('warn')
    expect(decisionTone('more_info')).toBe('warn')
    expect(decisionTone('decline_as_structured')).toBe('bad')
  })

  it('recorded runs replay for exactly the emails the picker sends', () => {
    expect(RECORDED.map((r) => r.message)).toEqual([SAMPLE_EMAILS[0]?.text, SAMPLE_EMAILS[2]?.text])
  })

  it('parses every card of the recorded clean bridge run, ending in an approved memo', () => {
    const parsed = uis(0).map(parseUi)
    expect(parsed.map((u) => u?.type)).toEqual([
      'intake',
      'screen',
      'underwriting',
      'comps',
      'memo',
    ])
    const uw = parsed[2]
    expect(uw?.type === 'underwriting' && uw.metrics[0]?.value).toBe('63.5%')
    expect(uw?.type === 'underwriting' && uw.sizing.maxLoan).toBe('$21,104,000')
    const memo = parsed[4]
    expect(memo?.type).toBe('memo')
    if (memo?.type !== 'memo') return
    expect(memo.recommendation.decision).toBe('approve')
    expect(memo.summary.length).toBeGreaterThan(20)
    expect(memo.sources.length).toBeGreaterThan(0)
  })

  it('the policy-breaking hotel run declines with failed rules', () => {
    const screen = uis(1)
      .map(parseUi)
      .find((u) => u?.type === 'screen')
    expect(screen?.type === 'screen' && screen.recommendation.decision).toMatch(/^decline/)
    expect(screen?.type === 'screen' && screen.counts.fail).toBeGreaterThan(0)
  })
})
