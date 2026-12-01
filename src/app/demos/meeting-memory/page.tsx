import { MeetingLibrary } from '@/components/demos/meeting-memory/MeetingLibrary'
import { MeetingMemoryDemo } from '@/components/demos/meeting-memory/MeetingMemoryDemo'
import { JsonLd } from '@/components/JsonLd'
import { BookLink } from '@/components/links'
import { PageHeader } from '@/components/Section'
import { breadcrumbLd, graph } from '@/lib/jsonld'
import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata({
  title: 'Meeting Memory: ask your meetings, get cited answers',
  description:
    'Live AI demo built from DAVE, Nolan Grout’s meeting app: ask what was promised, decided or worried about across a library of invented agency meetings and get answers that cite the exact moment.',
  path: '/demos/meeting-memory',
  ogKey: 'page/meeting-memory',
})

const DAVE_REPO = 'https://github.com/Gahroot/dave'

const BUILT = [
  {
    title: 'Built from DAVE',
    body: 'DAVE is the app I built to ask questions across a team’s recorded meetings. This demo uses the same flow: it searches every transcript moment, opens the meetings that matter and answers with a timestamped quote for each fact.',
  },
  {
    title: 'People, promises and follow-ups',
    body: 'It can look up who attended what, list the action items each person still owes (and flag the overdue ones), save a finding and draft a recap email or brief with numbered sources you can copy.',
  },
  {
    title: 'Live AI, invented meetings',
    body: 'Every answer is written live by a GPT model running on my own setup. Fernwick Marketing and all its meetings, people and quotes are made up. Open “Under the hood” to see each search and its results.',
  },
] as const

export default function MeetingMemoryPage() {
  return (
    <>
      <PageHeader
        eyebrow="Live AI demo"
        title="Ask your meetings what was promised"
        intro="Six weeks of meetings at a made-up marketing agency. Ask what a client was promised, which concerns keep coming up or who still owes what, and every answer points to the exact moment it was said."
      />
      <div className="rail mt-10 max-w-6xl">
        <MeetingMemoryDemo />

        <MeetingLibrary />

        <section className="mt-14" aria-labelledby="how-built">
          <h2 id="how-built" className="text-2xl font-semibold">
            How it’s built
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {BUILT.map((b) => (
              <div key={b.title} className="glass rounded-[var(--radius-region)] p-6">
                <h3 className="font-semibold">{b.title}</h3>
                <p className="mt-2 text-ink-muted">{b.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 max-w-3xl text-ink-muted">
            DAVE’s code is public:{' '}
            <a
              href={DAVE_REPO}
              className="text-action underline underline-offset-4"
              target="_blank"
              rel="noopener"
            >
              read it on GitHub
            </a>
            .
          </p>
        </section>

        <div
          className="glass mt-10 flex flex-col gap-4 rounded-[var(--radius-region)] p-6 sm:flex-row sm:items-center sm:justify-between"
          data-cta-view="demo"
        >
          <p className="max-w-xl">
            Want this on your own meeting recordings? I can set it up for your team.
          </p>
          <BookLink source="meeting-memory-demo">Book a call</BookLink>
        </div>
      </div>
      <JsonLd
        data={graph(
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Meeting Memory demo', path: '/demos/meeting-memory' },
          ])
        )}
      />
    </>
  )
}
