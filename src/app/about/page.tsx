import Image from 'next/image'
import Link from 'next/link'
import { CtaBand } from '@/components/CtaBand'
import { JsonLd } from '@/components/JsonLd'
import { PrestyjLink } from '@/components/links'
import { getProjects } from '@/lib/content'
import { PERSON_ID, breadcrumbLd, graph } from '@/lib/jsonld'
import { pageMetadata } from '@/lib/seo'
import { CLIENTS, OWNER_HEADSHOT, absoluteUrl } from '@/lib/site'

export const metadata = pageMetadata({
  title: 'About Nolan Grout',
  description:
    'Nolan Grout builds AI and automation systems for owners and executives, then teaches their teams to run them. See his approach, clients and workshop experience.',
  path: '/about',
  ogKey: 'page/about',
  type: 'profile',
})

export default function AboutPage() {
  const projects = getProjects()
  // Prestyj and EZ Coder are my own products, not clients.
  const clients = CLIENTS.filter((c) => c.name !== 'Prestyj' && c.name !== 'EZ Coder')
  return (
    <>
      <div className="rail grid max-w-5xl items-start gap-10 md:grid-cols-[1fr_14rem]">
        <header>
          <p className="eyebrow">About</p>
          <h1 className="mt-3 text-4xl font-semibold leading-[1.08] sm:text-5xl">
            I fix expensive problems with AI, then teach your team to run it.
          </h1>
          <p className="mt-5 text-lg text-ink-muted sm:text-xl">
            I’m Nolan Grout. I work with business owners and operators, from small brands to real
            estate funds. I start with one task people already do and build a tool around their
            work.
          </p>
        </header>
        <Image
          src={OWNER_HEADSHOT}
          alt="Nolan Grout"
          width={224}
          height={224}
          priority
          className="surface-card hidden rounded-[var(--radius-card)] md:block"
        />
      </div>

      <div className="rail mt-14 max-w-3xl space-y-10 text-lg">
        <section aria-labelledby="believe">
          <h2 id="believe" className="text-2xl font-semibold">
            What makes AI useful
          </h2>
          <p className="mt-3">
            AI is only as useful as the data it can trust. Most failed AI projects skip the boring
            part: a governed model of the business with permissions, lineage and evidence on every
            fact. I build that first, then put agents and ChatGPT or Claude connections on top, read
            only by default, citing their sources.
          </p>
        </section>
        <section aria-labelledby="teaching">
          <h2 id="teaching" className="text-2xl font-semibold">
            Teaching small-business operators
          </h2>
          <p className="mt-3">
            On September 15, 2026, I led a private AI workshop for dozens of small-business
            operators through the U.S. Chamber of Commerce Small Business Council. I made the
            presentation, led the session, and took their questions.{' '}
            <Link className="text-action" href="/writing/us-chamber-small-business-ai-workshop">
              Read my account of the session
            </Link>
            .
          </p>
        </section>
        <section aria-labelledby="work-with">
          <h2 id="work-with" className="text-2xl font-semibold">
            Who I work with
          </h2>
          <p className="mt-3">
            Asset managers, COOs and owners who need answers across Yardi, Monday.com, SharePoint,
            CRMs and spreadsheets without hiring a data team. Clients include{' '}
            {clients.map((c, i) => (
              <span key={c.name}>
                {i > 0 && (i === clients.length - 1 ? ' and ' : ', ')}
                {c.url ? (
                  <a href={c.url} rel="noopener" target="_blank" className="text-action">
                    {c.name}
                  </a>
                ) : (
                  c.name
                )}
              </span>
            ))}
            .
          </p>
        </section>
        <section aria-labelledby="how">
          <h2 id="how" className="text-2xl font-semibold">
            How engagements run
          </h2>
          <p className="mt-3">
            You work with me directly. We start from one decision or one repeated job, ship to
            production early, and keep checks in CI so the system stays honest. I also build{' '}
            <PrestyjLink campaign="about" className="text-action">
              Prestyj
            </PrestyjLink>
            , AI voice agents for businesses that live on the phone.
          </p>
        </section>
        {projects.length > 0 && (
          <section aria-labelledby="selected">
            <h2 id="selected" className="text-2xl font-semibold">
              Selected work
            </h2>
            <ul className="mt-3 list-disc space-y-1 pl-6">
              {projects.map((p) => (
                <li key={p.slug}>
                  <Link href={`/work/${p.slug}`} className="text-action">
                    {p.title}
                  </Link>
                  {!p.title.includes(p.client) && (
                    <span className="text-ink-muted">, {p.client}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="rail mt-24">
        <CtaBand source="about" />
      </div>
      <JsonLd
        data={graph(
          {
            '@type': 'ProfilePage',
            '@id': `${absoluteUrl('/about')}#profile`,
            url: absoluteUrl('/about'),
            name: 'About Nolan Grout',
            mainEntity: { '@id': PERSON_ID },
          },
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'About', path: '/about' },
          ])
        )}
      />
    </>
  )
}
