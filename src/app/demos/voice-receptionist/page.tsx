import { TextFallback } from '@/components/demos/voice-receptionist/TextFallback'
import { VoiceCall } from '@/components/demos/voice-receptionist/VoiceCall'
import { JsonLd } from '@/components/JsonLd'
import { BookLink } from '@/components/links'
import { PageHeader } from '@/components/Section'
import { breadcrumbLd, graph } from '@/lib/jsonld'
import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata({
  title: 'AI voice receptionist: call it from your browser',
  description:
    'Talk to Ava, a live AI receptionist for a fictional real estate brokerage. She answers questions about listings, books a showing and hands the lead to a human agent. Built from Prestyj, Nolan Grout’s AI calling product.',
  path: '/demos/voice-receptionist',
  ogKey: 'page/voice-receptionist',
})

const REPO = 'https://github.com/Gahroot/Prestyj-website'
const PRESTYJ = 'https://prestyj.com'

const BUILT = [
  {
    title: 'The real Prestyj call flow',
    body: 'Prestyj answers calls for real estate teams. Ava follows the same playbook: help with what the caller asked, qualify them one question at a time (buying or selling, area, timeline, budget, financing), book the next step, then hand off to the right agent with a summary and an urgency level.',
  },
  {
    title: 'Real-time voice AI',
    body: 'Your voice goes straight to a realtime GPT voice model running on Nolan’s own Codex setup, so Ava hears you, answers out loud and can be interrupted like a person. If the voice line is busy, the text chat below uses the same assistant and the same tools.',
  },
  {
    title: 'Tools you can inspect',
    body: 'Ava can’t make things up about homes: she searches listings, checks the calendar, books a time and writes the handoff with tools. Each one shows up as it runs, and the text chat’s “Under the hood” panel shows the exact inputs and outputs.',
  },
] as const

const link = 'text-action underline underline-offset-4'

export default function VoiceReceptionistPage() {
  return (
    <>
      <PageHeader
        eyebrow="Live AI demo"
        title="Call an AI receptionist from your browser"
        intro="Ava answers the phone for Harborline Realty, a made-up brokerage. Ask about a home, say you want to buy or sell, or ask for a person. She’ll answer, book a time and hand you off to an agent. Every home, agent and booking here is invented."
      />
      <div className="rail mt-10 max-w-6xl">
        <VoiceCall />
        <p className="mt-3 text-sm text-ink-muted">
          Uses your microphone for the call only; nothing is recorded or saved. Calls end after 5
          minutes.
        </p>

        <section className="mt-14" aria-labelledby="text-chat">
          <h2 id="text-chat" className="text-2xl font-semibold">
            Rather type? Chat with Ava instead
          </h2>
          <p className="mt-2 max-w-3xl text-ink-muted">
            Same assistant, same tools, no microphone needed.
          </p>
          <div className="mt-6">
            <TextFallback />
          </div>
        </section>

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
            See the product at{' '}
            <a href={PRESTYJ} className={link} target="_blank" rel="noopener">
              prestyj.com
            </a>{' '}
            and its public code{' '}
            <a href={REPO} className={link} target="_blank" rel="noopener">
              on GitHub
            </a>
            . Harborline Realty, its agents and its listings are synthetic, bookings are simulated
            and no messages are sent.
          </p>
        </section>

        <div
          className="glass mt-10 flex flex-col gap-4 rounded-[var(--radius-region)] p-6 sm:flex-row sm:items-center sm:justify-between"
          data-cta-view="demo"
        >
          <p className="max-w-xl">
            Missing calls while you’re with clients? I can build a receptionist like Ava for your
            business, on your listings and your calendar.
          </p>
          <BookLink source="voice-receptionist-demo">Book a call</BookLink>
        </div>
      </div>
      <JsonLd
        data={graph(
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'AI voice receptionist demo', path: '/demos/voice-receptionist' },
          ])
        )}
      />
    </>
  )
}
