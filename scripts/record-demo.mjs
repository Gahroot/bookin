// Records real live runs for a demo so the page can replay them when live AI is unavailable.
// Usage: node scripts/record-demo.mjs <slug> "question 1" ["question 2" ...]
// Engine: DEMO_ENGINE (default http://localhost:8899, see engine/scripts/demo-dev.mjs).
// Writes src/lib/demos/<slug>/recorded.json (each question is recorded as its own fresh conversation).
import { mkdir, writeFile } from 'node:fs/promises'

const [slug, ...questions] = process.argv.slice(2)
if (!slug || questions.length === 0) {
  console.error('usage: node scripts/record-demo.mjs <slug> "question" ...')
  process.exit(1)
}
const base = (process.env.DEMO_ENGINE || 'http://localhost:8899').replace(/\/+$/, '')
const turns = []
for (const message of questions) {
  const res = await fetch(`${base}/api/demo/${slug}/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message, items: [] }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status} for "${message}"`)
  const raw = (await res.text()).replace(/\r\n/g, '\n')
  const events = raw
    .split('\n\n')
    .filter((b) => b.startsWith('event:'))
    .map((b) => {
      const lines = b.split('\n')
      return { event: lines[0].slice(6).trim(), data: JSON.parse(lines.slice(1).join('\n').replace(/^data: ?/gm, '')) }
    })
  const err = events.find((e) => e.event === 'error')
  if (err) throw new Error(`live run failed for "${message}": ${JSON.stringify(err.data)}`)
  if (!events.some((e) => e.event === 'done')) throw new Error(`incomplete run for "${message}"`)
  // Merge consecutive text deltas into ~40-char chunks so the file stays small but still streams on replay.
  const compact = []
  for (const e of events) {
    const prev = compact.at(-1)
    if ((e.event === 'text' || e.event === 'thinking') && prev && prev.event === e.event && prev.data.delta.length < 40)
      prev.data.delta += e.data.delta
    else if (e.event !== 'done') compact.push(e)
  }
  turns.push({ message, events: compact })
  console.log(`recorded "${message}" (${compact.length} events)`)
}
await mkdir(`src/lib/demos/${slug}`, { recursive: true })
await writeFile(`src/lib/demos/${slug}/recorded.json`, JSON.stringify(turns, null, 1) + '\n')
console.log(`wrote src/lib/demos/${slug}/recorded.json`)
