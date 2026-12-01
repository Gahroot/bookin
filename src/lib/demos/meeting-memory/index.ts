// Site-side data and types for the Meeting Memory live demo (engine: engine/src/demos/meeting-memory.js).
import type { LiveEvent, RecordedTurn } from '@/lib/live/stream'
import libraryJson from './library.json'
import recordedJson from './recorded.json'
import type { LibraryMeeting, MeetingKind, SiteLibrary } from './site-index'

export type { LibraryMeeting, MeetingKind, SiteLibrary }

export const LIBRARY: SiteLibrary = {
  ...libraryJson,
  meetings: libraryJson.meetings.map((m) => ({ ...m, kind: m.kind as MeetingKind })),
}

export const SUGGESTIONS = [
  'What did we promise Harbor Dental about the launch date?',
  'Which client concerns came up more than once this month?',
  'What action items does Maria still owe?',
  'Draft a recap email for the Thursday client call',
] as const

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "2026-11-12" -> "12 Nov" */
export function shortDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number)
  return `${d ?? ''} ${MONTHS[(m ?? 1) - 1] ?? ''}`
}
export function weekdayOf(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  })
}

const EVENTS = new Set([
  'meta',
  'text',
  'thinking',
  'tool_call',
  'tool_result',
  'ui',
  'usage',
  'done',
  'error',
])
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** Recorded real runs (scripts/record-demo.mjs), shape-checked before replay. */
export function toRecorded(raw: unknown): RecordedTurn[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((t: unknown) => {
    if (!isObj(t) || typeof t.message !== 'string' || !Array.isArray(t.events)) return []
    const events = t.events.filter(
      (e: unknown) =>
        isObj(e) && typeof e.event === 'string' && EVENTS.has(e.event) && isObj(e.data)
    ) as LiveEvent[]
    return [{ message: t.message, events }]
  })
}
export const RECORDED: readonly RecordedTurn[] = toRecorded(recordedJson)

// ---- `ui` payloads streamed by the engine's tools ----------------------------------------------

export interface Moment {
  ref: string
  t: string
  speaker: string
  text: string
  tags: string[]
}
export interface Source {
  n: number
  ref: string
  meeting: string
  date: string
  t: string
  speaker: string
  quote: string
}
export interface SearchUi {
  kind: 'search'
  query: string
  scope: number
  found: number
  meetings: number
  hits: (Moment & { meetingId: string; meeting: string; date: string })[]
}
export interface MeetingUi {
  kind: 'meeting'
  id: string
  title: string
  date: string
  weekday: string
  start: string
  minutes: number
  type: MeetingKind
  client: string | null
  participants: { name: string; org: string }[]
  summary: string
  moments: Moment[]
}
export interface PeopleUi {
  kind: 'people'
  query: string
  people: {
    name: string
    role: string
    org: string
    meetings: number
    lastMet: string | null
    openActionItems: number
  }[]
}
export interface ActionsUi {
  kind: 'actions'
  title: string
  asOf: string
  items: {
    id: string
    owner: string
    task: string
    client: string
    due: string | null
    status: 'open' | 'done'
    overdue: boolean
    source: string
    sourceCite: string
    latest: string | null
  }[]
}
export interface FindingUi {
  kind: 'finding'
  title: string
  body: string
  sources: Source[]
}
export interface DocumentUi {
  kind: 'document'
  title: string
  format: 'email' | 'markdown'
  filename: string
  body: string
  sources: Source[]
}
export type MeetingMemoryUi = SearchUi | MeetingUi | PeopleUi | ActionsUi | FindingUi | DocumentUi

const LIST_FIELD: Record<MeetingMemoryUi['kind'], string> = {
  search: 'hits',
  meeting: 'moments',
  people: 'people',
  actions: 'items',
  finding: 'sources',
  document: 'sources',
}

/** Accepts only payloads with a known `kind` and its list field, so a stray shape never crashes a card. */
export function asUi(ui: unknown): MeetingMemoryUi | null {
  if (!isObj(ui) || typeof ui.kind !== 'string' || !(ui.kind in LIST_FIELD)) return null
  const field = LIST_FIELD[ui.kind as MeetingMemoryUi['kind']]
  return Array.isArray(ui[field]) ? (ui as unknown as MeetingMemoryUi) : null
}

/** The file a document card downloads: the body plus numbered sources, like DAVE's Markdown export. */
export function documentFile(
  doc: Pick<DocumentUi, 'title' | 'format' | 'body' | 'sources'>
): string {
  const head = doc.format === 'email' ? `Subject: ${doc.title}` : `# ${doc.title}`
  const sources = doc.sources.map(
    (s) => `${s.n}. ${s.meeting}, ${s.date}, ${s.t}, ${s.speaker}: “${s.quote}”`
  )
  return [
    head,
    doc.body,
    sources.length ? `---\nSources (synthetic demo meetings)\n\n${sources.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')
    .concat('\n')
}
