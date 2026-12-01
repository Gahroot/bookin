import Link from 'next/link'
import { JsonLd } from '@/components/JsonLd'
import { BookLink } from '@/components/links'
import { PageHeader } from '@/components/Section'
import { breadcrumbLd, graph } from '@/lib/jsonld'
import { pageMetadata } from '@/lib/seo'
import { LIVE_DEMOS } from '@/lib/showcase'
import styles from '../portfolio.module.css'

export const metadata = pageMetadata({
  title: 'Live AI demos',
  description:
    'Talk to working AI rebuilt from apps Nolan Grout has shipped: an AI front desk, a voice receptionist, cited answers from business records and meetings, and a credit memo drafted from a broker email.',
  path: '/demos',
  ogKey: 'page/demos',
})

const HOW = [
  {
    t: 'Real AI, live',
    d: 'Every answer is generated while you watch, by the same kind of agent I build for clients.',
  },
  {
    t: 'Made-up data',
    d: 'The companies, people, meetings and deals are invented, so you can push as hard as you like.',
  },
  {
    t: 'Nothing hidden',
    d: 'Open “under the hood” to see each tool the AI used, what it sent and got back, and its sources.',
  },
]

export default function DemosPage() {
  return (
    <>
      <PageHeader
        eyebrow="Live demos"
        title="Try the AI I build for businesses"
        intro="Each demo is rebuilt from an app I’ve shipped. Ask it anything; it’s running live."
      />
      <div className={`rail mt-10 max-w-6xl ${styles.tokens}`}>
        <ul className={styles.demoGrid}>
          {LIVE_DEMOS.map((d, i) => (
            <li key={d.slug}>
              <Link href={`/demos/${d.slug}`} className={styles.demoCard} data-first={i === 0}>
                <span className={styles.demoTop}>
                  <span className={styles.modeTag}>
                    {d.mode === 'Voice' ? '◉ Voice' : '● Live chat'}
                  </span>
                  <span>From {d.from}</span>
                </span>
                <span className={styles.demoTitle}>{d.title}</span>
                <span className={styles.demoBlurb}>{d.blurb}</span>
                <span className={styles.demoCta}>
                  {d.tryIt} <span aria-hidden="true">→</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {HOW.map((h) => (
            <div key={h.t} className="glass rounded-[var(--radius-region)] p-5">
              <p className="font-semibold">{h.t}</p>
              <p className="mt-1 text-sm text-ink-muted">{h.d}</p>
            </div>
          ))}
        </div>
        <div
          className="glass mt-8 flex flex-col gap-4 rounded-[var(--radius-region)] p-6 sm:flex-row sm:items-center sm:justify-between"
          data-cta-view="demos"
        >
          <p className="max-w-xl">
            Want one of these working on your own business? Bring one task that slows you down.
          </p>
          <BookLink source="demos">Book a call</BookLink>
        </div>
      </div>
      <JsonLd
        data={graph(
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Live demos', path: '/demos' },
          ])
        )}
      />
    </>
  )
}
