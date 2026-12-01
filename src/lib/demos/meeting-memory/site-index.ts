// Builds the small meeting index the page shows from the engine's full library (no transcripts).

export interface EngineSegment {
  t: string
  speaker: string
  text: string
  tags?: string[]
  topic?: string
}

export interface EngineMeeting {
  id: string
  title: string
  date: string
  start: string
  minutes: number
  kind: string
  client: string | null
  participants: string[]
  summary: string
  segments: EngineSegment[]
}

export interface EngineLibrary {
  company: string
  about: string
  today: string
  people: { name: string; role: string; org: string }[]
  meetings: EngineMeeting[]
}

export type MeetingKind = 'client' | 'internal' | 'sales' | 'vendor'

export interface LibraryMeeting {
  id: string
  title: string
  date: string
  start: string
  minutes: number
  kind: MeetingKind
  client: string | null
  participants: { name: string; org: string }[]
  summary: string
  moments: number
}

export interface SiteLibrary {
  company: string
  about: string
  meetings: LibraryMeeting[]
}

const KINDS: readonly string[] = ['client', 'internal', 'sales', 'vendor']
const isKind = (k: string): k is MeetingKind => KINDS.includes(k)

export function toSiteIndex(lib: EngineLibrary): SiteLibrary {
  const orgOf = new Map(lib.people.map((p) => [p.name, p.org]))
  return {
    company: lib.company,
    about: lib.about,
    meetings: lib.meetings.map((m) => ({
      id: m.id,
      title: m.title,
      date: m.date,
      start: m.start,
      minutes: m.minutes,
      kind: isKind(m.kind) ? m.kind : 'internal',
      client: m.client,
      participants: m.participants.map((name) => ({ name, org: orgOf.get(name) ?? '' })),
      summary: m.summary,
      moments: m.segments.length,
    })),
  }
}
