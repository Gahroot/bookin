import Link from 'next/link'
import { AskTheBusinessDemo } from '@/components/demos/ask-the-business/AskTheBusinessDemo'
import { JsonLd } from '@/components/JsonLd'
import { BookLink } from '@/components/links'
import { PageHeader } from '@/components/Section'
import { breadcrumbLd, graph } from '@/lib/jsonld'
import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata({
  title: 'Ask the Business: cited answers from company data',
  description:
    'Chat with a live AI that answers questions about a made-up property company from its rent rolls, loans, leases and documents. Every figure is cited, past dates are answerable and each role sees only what it should.',
  path: '/demos/ask-the-business',
  ogKey: 'page/ask-the-business',
})

const CASE = '/writing/portfolio-risk-review-in-minutes-with-chatgpt'

const TRY = [
  {
    title: 'Cited answers',
    ask: 'Which assets should I worry about and who manages them?',
    body: 'A ranked list with the reason, the asset and property manager, and the record behind each number.',
  },
  {
    title: 'Answers for any date',
    ask: 'What was Fable Commons occupancy in August, and did that number change?',
    body: 'It answers for the date you ask about, and shows a figure that was reported one way and corrected later.',
  },
  {
    title: 'Same question, two roles',
    ask: 'When does the Mirage Works loan mature?',
    body: 'An Asset Manager gets the date and the lender letter. A Leasing Agent is told plainly that loan data isn’t theirs to see.',
  },
  {
    title: 'No guessing',
    ask: 'What is the Greenleaf lease expiry?',
    body: 'The answer depends on who’s asking. If the record that decides it is hidden, it says so instead of giving an older date.',
  },
] as const

const BUILT = [
  {
    title: 'Facts with a memory',
    body: 'The data layer is rebuilt from Triten OS, the private operating platform Nolan built for a real estate company. Every figure is stored with when it was true, when it was recorded, where it came from and who may see it. That is how it can answer “what did we know in September” and show corrections.',
  },
  {
    title: 'Rules in the code',
    body: 'Before anything is shown, the system picks the one right answer using a source-of-truth order, and only then checks your role. If the answer is off-limits, you get “not available to your role”, never a lower-quality copy.',
  },
  {
    title: 'Live AI, six tools',
    body: 'A live GPT model running on Nolan’s Codex setup chooses among six read-only tools: risk ranking, property brief, fact lookup, history, lease expiries and document search. Open “Under the hood” to see each call and its sources.',
  },
] as const

export default function AskTheBusinessPage() {
  return (
    <>
      <PageHeader
        eyebrow="Live AI demo"
        title="Ask the business, get cited answers"
        intro="Ask a made-up property company anything about its buildings, loans, leases and documents. Every answer cites its record, says how current it is, and respects what your role is allowed to see. The company, people and numbers are all invented."
      />
      <div className="rail mt-10 max-w-6xl">
        <AskTheBusinessDemo />

        <section className="mt-14" aria-labelledby="try">
          <h2 id="try" className="text-2xl font-semibold">
            Things to try
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {TRY.map((t) => (
              <div key={t.title} className="glass rounded-[var(--radius-region)] p-6">
                <h3 className="font-semibold">{t.title}</h3>
                <p className="mt-2 font-medium">“{t.ask}”</p>
                <p className="mt-2 text-ink-muted">{t.body}</p>
              </div>
            ))}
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
            Triten OS is private, so it’s described here rather than linked. Read how the same idea
            works for a real portfolio in{' '}
            <Link href={CASE} className="text-action underline underline-offset-4">
              Portfolio risk review in minutes with ChatGPT
            </Link>
            .
          </p>
        </section>

        <div
          className="glass mt-10 flex flex-col gap-4 rounded-[var(--radius-region)] p-6 sm:flex-row sm:items-center sm:justify-between"
          data-cta-view="demo"
        >
          <p className="max-w-xl">
            Want answers like this from your own company’s data, with the same controls?
          </p>
          <BookLink source="ask-the-business-demo">Book a call</BookLink>
        </div>
      </div>
      <JsonLd
        data={graph(
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Ask the Business demo', path: '/demos/ask-the-business' },
          ])
        )}
      />
    </>
  )
}
