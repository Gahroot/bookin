import { BookingFlow } from '@/components/book/BookingFlow'
import { JsonLd } from '@/components/JsonLd'
import { PageHeader } from '@/components/Section'
import { breadcrumbLd, graph } from '@/lib/jsonld'
import { pageMetadata } from '@/lib/seo'
import { OWNER_EMAIL } from '@/lib/site'

export const metadata = pageMetadata({
  title: 'Book a call with Nolan Grout',
  description:
    'Tell Nolan Grout about the operational problem that costs you most. If it’s a fit, book a 30-minute call with him. Three short steps, about two minutes.',
  path: '/book',
  ogKey: 'page/book',
})

const POINTS = [
  { t: '30 minutes', d: 'One problem, what it costs you and whether it’s worth fixing.' },
  { t: 'Direct', d: 'You talk to me, the person who builds it.' },
  {
    t: 'Built for you',
    d: 'I do the work in the tools you already use.',
  },
]

export default function BookPage() {
  return (
    <>
      <PageHeader
        eyebrow="Book a call"
        title="Tell me what’s costing you"
        intro="Three short steps. If I can help, you pick a time with me. If I can’t, I’ll tell you what to do instead."
      />
      <div className="rail mt-10 grid max-w-5xl gap-8 lg:grid-cols-[1fr_16rem]">
        <BookingFlow />
        <aside className="space-y-3">
          {POINTS.map((p) => (
            <div key={p.t} className="glass rounded-[var(--radius-region)] p-5">
              <p className="font-semibold">{p.t}</p>
              <p className="mt-1 text-sm text-ink-muted">{p.d}</p>
            </div>
          ))}
          <p className="px-1 text-sm text-ink-muted">
            Prefer email?{' '}
            <a href={`mailto:${OWNER_EMAIL}`} className="text-action">
              {OWNER_EMAIL}
            </a>
          </p>
        </aside>
      </div>
      <JsonLd
        data={graph(
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Book a call', path: '/book' },
          ])
        )}
      />
    </>
  )
}
