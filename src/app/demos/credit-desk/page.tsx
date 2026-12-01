import { CreditDeskDemo } from '@/components/demos/credit-desk/CreditDeskDemo'
import { JsonLd } from '@/components/JsonLd'
import { BookLink } from '@/components/links'
import { PageHeader } from '@/components/Section'
import { breadcrumbLd, graph } from '@/lib/jsonld'
import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata({
  title: 'Demo: turn a broker email into a credit memo',
  description:
    'Live AI demo on synthetic deals: a broker email becomes a structured deal, is screened against an illustrative credit box, underwritten on a deterministic engine and written up as a cited credit memo.',
  path: '/demos/credit-desk',
  ogKey: 'page/credit-desk',
})

const STEPS = [
  {
    title: 'Extraction, checked against the email',
    body: 'The AI reads the broker email and fills in the deal: property, request, value, NOI, pricing and term. Each field carries a quote from the email, and the tool confirms the quote is really there. Anything missing or unconfirmed is flagged instead of guessed.',
  },
  {
    title: 'A deterministic engine does every calculation',
    body: 'LTV, LTC, DSCR, debt yield, loan sizing and the stress table come from plain code using exact decimal math. The AI never does the math. Run the same deal twice and you get the same numbers.',
  },
  {
    title: 'A memo where every figure has a source',
    body: 'The AI writes only the summary, rationale, risks and conditions. Before the memo is accepted, every number in that text is checked against the engine’s output or the email, and every citation must point to a real email line, comp or policy rule. If anything doesn’t match, the draft is rejected and rewritten.',
  },
] as const

export default function CreditDeskPage() {
  return (
    <>
      <PageHeader
        eyebrow="Live AI demo"
        title="From broker email to credit memo"
        intro="Pick a broker email (or paste your own) and watch an AI deal desk pull out the deal, screen it against a credit box, run the numbers and draft a cited credit memo. The lender, Northgate Bridge Lending, is fictional, its credit policy is illustrative, and every deal, broker and comp is made up."
      />
      <div className="rail mt-10 max-w-6xl">
        <CreditDeskDemo />

        <section className="mt-14" aria-labelledby="how-built">
          <h2 id="how-built" className="text-2xl font-semibold">
            How it’s built
          </h2>
          <p className="text-ink-muted mt-3 max-w-3xl">
            This is a smaller version of Credit Desk, a platform kit Nolan built for lenders. The
            kit is private, so it’s described here rather than linked. The demo runs live on GPT
            through Nolan’s Codex runtime, and you can open “under the hood” to see every tool call.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.title} className="glass rounded-[var(--radius-panel)] p-5">
                <h3 className="font-semibold">{s.title}</h3>
                <p className="text-ink-muted mt-2 text-sm">{s.body}</p>
              </div>
            ))}
          </div>
          <p className="text-ink-muted mt-4 max-w-3xl text-sm">
            The credit policy (rules P1 to P10) is an illustration, not any real lender’s method.
            All data is synthetic. Emails are treated as untrusted input, so instructions hidden
            inside them are ignored.
          </p>
        </section>

        <div
          className="glass mt-10 flex flex-col gap-4 rounded-[var(--radius-region)] p-6 sm:flex-row sm:items-center sm:justify-between"
          data-cta-view="demo"
        >
          <p className="max-w-xl">
            Want this on your own credit policy, deal flow and memo template? Nolan builds it to fit
            how your team already underwrites.
          </p>
          <BookLink source="demo">Book a call about your deal desk</BookLink>
        </div>
      </div>
      <JsonLd
        data={graph(
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Credit Desk demo', path: '/demos/credit-desk' },
          ])
        )}
      />
    </>
  )
}
