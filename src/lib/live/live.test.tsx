import { describe, expect, it } from 'vitest'
import { parseBlock, readEvents, replayTurn, type LiveEvent } from './stream'
import { applyEvent, newTurn } from './turns'

function streamOf(text: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text)
  return new ReadableStream({
    start(c) {
      // Split mid-event to prove buffering works.
      c.enqueue(bytes.slice(0, 17))
      c.enqueue(bytes.slice(17))
      c.close()
    },
  })
}

describe('live stream', () => {
  it('parses SSE blocks and ignores pings and unknown events', async () => {
    const raw =
      ': ping\n\nevent: meta\ndata: {"model":"m","demo":"d","runtime":"r"}\n\n' +
      'event: text\ndata: {"delta":"Hi"}\n\nevent: weird\ndata: {}\n\nevent: done\ndata: {"items":[]}\n\n'
    const out: LiveEvent[] = []
    for await (const e of readEvents(streamOf(raw))) out.push(e)
    expect(out.map((e) => e.event)).toEqual(['meta', 'text', 'done'])
    expect(parseBlock('event: text\ndata: not json')).toBeNull()
  })

  it('folds events into a turn with tool steps, citations, ui and text', () => {
    const evs: LiveEvent[] = [
      { event: 'meta', data: { model: 'gpt', demo: 'd', runtime: 'r' } },
      { event: 'thinking', data: { delta: 'Check ' } },
      { event: 'thinking', data: { delta: 'records' } },
      {
        event: 'tool_call',
        data: { id: 'c1', name: 'lookup', label: 'Looking up', args: { q: 1 } },
      },
      {
        event: 'tool_result',
        data: {
          id: 'c1',
          name: 'lookup',
          ok: true,
          ms: 12,
          result: { a: 1 },
          citations: [{ id: 'doc', title: 'Doc' }],
        },
      },
      { event: 'ui', data: { id: 'c1', name: 'lookup', ui: { card: 1 } } },
      { event: 'text', data: { delta: 'Answer' } },
      { event: 'done', data: { items: [] } },
    ]
    const t = evs.reduce(applyEvent, newTurn(1, 'q'))
    expect(t.model).toBe('gpt')
    expect(t.steps[0]).toEqual({ kind: 'thinking', text: 'Check records' })
    expect(t.steps[1]).toMatchObject({ kind: 'tool', done: true, ok: true, ms: 12 })
    expect(t.uis).toHaveLength(1)
    expect(t.text).toBe('Answer')
    expect(t.status).toBe('done')
  })

  it('replays a recorded turn in order, skipping terminal events', async () => {
    const seen: string[] = []
    await replayTurn(
      {
        message: 'q',
        events: [
          { event: 'text', data: { delta: 'a' } },
          { event: 'done', data: { items: [] } },
        ],
      },
      (e) => {
        seen.push(e.event)
      },
      { sleep: () => Promise.resolve() }
    )
    expect(seen).toEqual(['text'])
  })
})

describe('Markdown', () => {
  it('renders pipe tables as real tables', async () => {
    const { render } = await import('@testing-library/react')
    const { Markdown } = await import('@/components/live/Markdown')
    const { container } = render(
      <Markdown text={'Top risks:\n\n| Asset | Risk |\n|---|---|\n| **Mirage** | Loan |'} />
    )
    expect(container.querySelectorAll('th')).toHaveLength(2)
    expect(container.querySelector('td strong')?.textContent).toBe('Mirage')
  })
})

describe('pre-tool text', () => {
  it('moves text written before a tool call out of the answer bubble', () => {
    const evs: LiveEvent[] = [
      { event: 'text', data: { delta: 'Sounds good. How big is the team?' } },
      { event: 'tool_call', data: { id: 'c1', name: 'q', label: 'Scoring', args: {} } },
      {
        event: 'tool_result',
        data: { id: 'c1', name: 'q', ok: true, ms: 1, result: {}, citations: [] },
      },
      { event: 'text', data: { delta: 'Sounds good. How big is the team?' } },
    ]
    const t = evs.reduce(applyEvent, newTurn(1, 'q'))
    expect(t.text).toBe('Sounds good. How big is the team?')
    expect(t.steps[0]).toEqual({ kind: 'said', text: 'Sounds good. How big is the team?' })
  })
})

describe('citation markers', () => {
  it('turns evidence ids into numbered markers and keeps links', async () => {
    const { render } = await import('@testing-library/react')
    const { Markdown } = await import('@/components/live/Markdown')
    const { container } = render(
      <Markdown
        text={
          'Occupancy fell to 76.4% [F-P04-OCC-2610] [F-P04-OCC-2607]. Loan extended [DOC-101]. Again [F-P04-OCC-2610]. See [memo](/demos) and [E1, C2] or [harbor-kickoff@11:20].'
        }
      />
    )
    const sups = [...container.querySelectorAll('sup.live-cite')].map((e) => e.textContent)
    expect(sups).toEqual(['1,2', '3', '1', '4,5', '6'])
    expect(container.textContent).not.toContain('[F-P04')
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/demos')
  })
})

describe('reasoning summaries', () => {
  it('hides summaries that are only a bold title', async () => {
    const { hasSubstance } = await import('./turns')
    expect(hasSubstance('**Waiting for further input**')).toBe(false)
    expect(hasSubstance('**Waiting**\n\n')).toBe(false)
    expect(hasSubstance('**Plan**\n\nCheck the calendar before offering any times.')).toBe(true)
  })
})

describe('dedupeText', () => {
  it('collapses an answer the model wrote twice in a row', async () => {
    const { dedupeText } = await import('./turns')
    const a = 'An AI receptionist could answer calls. What phone system do you use today?'
    expect(dedupeText(a + a)).toBe(a)
    expect(dedupeText(`${a}\n\n${a}`)).toBe(a)
    expect(dedupeText(a)).toBe(a)
    expect(dedupeText('Yes. Yes.')).toBe('Yes. Yes.')
  })
})
