import Link from 'next/link'
import { FrontDeskDemo } from '@/components/demos/front-desk/FrontDeskDemo'
import { JsonLd } from '@/components/JsonLd'
import { BookLink } from '@/components/links'
import { PageHeader } from '@/components/Section'
import { breadcrumbLd, graph } from '@/lib/jsonld'
import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata({
  title: 'AI front desk: tell it about your business, book a call',
  description:
    'Chat with a live AI front desk built from The Tribunal, Nolan Grout’s AI CRM. It asks about your business, explains what Nolan could build and, if it’s a fit, books a real 30-minute call with him.',
  path: '/demos/front-desk',
  ogKey: 'page/front-desk',
})

const TRIBUNAL_REPO = 'https://github.com/Gahroot/the-tribunal'

const BUILT = [
  {
    title: 'The flow comes from The Tribunal',
    body: 'The Tribunal is the AI CRM Nolan built to capture leads, follow up by voice and text, and book appointments. This front desk uses the same playbook: one question at a time, a fit score based on need, budget, timeline and who decides, then real open times.',
  },
  {
    title: 'Real AI, real calendar',
    body: 'Every reply is written live by a GPT model running on Nolan’s own setup. Open times come straight from his calendar, and nothing is booked until you confirm your name, email and the time. The call is for owners and executives with a real problem to fix.',
  },
  {
    title: 'Nothing hidden',
    body: 'Open “Under the hood” to see each step the assistant took: the fit score, the calendar check and the booking, with the exact inputs and outputs.',
  },
] as const

export default function FrontDeskPage() {
  return (
    <>
      <PageHeader
        eyebrow="Live AI demo"
        title="Tell my AI front desk about your business"
        intro="It asks a few questions, explains what I could build for you and, if it’s a fit, books a 30-minute call with me. It’s an AI assistant, and the call is with me, Nolan."
      />
      <div className="rail mt-10 max-w-6xl">
        <FrontDeskDemo />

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
            The Tribunal’s code is public:{' '}
            <a
              href={TRIBUNAL_REPO}
              className="text-action underline underline-offset-4"
              target="_blank"
              rel="noopener"
            >
              read it on GitHub
            </a>
            . What you agree to share here is saved so I can reply and prepare; see the{' '}
            <Link href="/privacy" className="text-action underline underline-offset-4">
              privacy notes
            </Link>
            .
          </p>
        </section>

        <div
          className="glass mt-10 flex flex-col gap-4 rounded-[var(--radius-region)] p-6 sm:flex-row sm:items-center sm:justify-between"
          data-cta-view="demo"
        >
          <p className="max-w-xl">Rather fill in a short form? It leads to the same call.</p>
          <BookLink source="front-desk-demo">Book a call</BookLink>
        </div>
      </div>
      <JsonLd
        data={graph(
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'AI front desk demo', path: '/demos/front-desk' },
          ])
        )}
      />
    </>
  )
}
