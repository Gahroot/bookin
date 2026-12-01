import Image from 'next/image'
import Link from 'next/link'
import { ArticleCard } from '@/components/cards'
import { JsonLd } from '@/components/JsonLd'
import { BookLink } from '@/components/links'
import { getArticles, getProjects } from '@/lib/content'
import { PERSON_ID, graph } from '@/lib/jsonld'
import { pageMetadata } from '@/lib/seo'
import {
  GITHUB_URL,
  OWNER_EMAIL,
  OWNER_HEADSHOT,
  SITE_DESCRIPTION,
  SITE_TITLE,
  SITE_URL,
} from '@/lib/site'
import styles from './portfolio.module.css'

export const metadata = {
  ...pageMetadata({
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    path: '/',
    ogKey: 'page/home',
  }),
  title: { absolute: SITE_TITLE },
}

const WORKSHOP = '/writing/us-chamber-small-business-ai-workshop'

const PROCESS = [
  {
    title: 'Find the job',
    label: 'Listen first',
    icon: '◎',
    steps: ['One recurring task', 'The tools you already use', 'A clear measure of success'],
    text: 'Start with a real job the business wants to make easier. If plain automation is enough, use it.',
  },
  {
    title: 'Build it together',
    label: 'Make it useful',
    icon: '✳',
    steps: [
      'A working prototype',
      'Test it on real examples',
      'Keep human review where it matters',
    ],
    text: 'Work side by side with the people who will use it. Test what happens when the AI gets it wrong.',
  },
  {
    title: 'Teach the handoff',
    label: 'Make it stick',
    icon: '↗',
    steps: ['A repeatable workflow', 'A short playbook', 'Practice without me'],
    text: 'Show the team how to run, check and change it. The business should be able to keep using it on its own.',
  },
]

const CASES = [
  {
    slug: 'back2sleepnow-content-engine',
    name: 'Back2SleepNow',
    category: 'Small business · Content operations',
    title: 'A small brand can publish without a full editorial team',
    proof: 'See the published pull request',
    outcomeEvidence: 'E1',
    mark: '01',
    visual: ['Research & draft', 'Check claims against sources', 'Publish or flag for review'],
  },
  {
    slug: 'triten-os',
    name: 'Triten OS',
    category: 'Real estate · ChatGPT & data',
    title: 'Turn scattered records into a cited risk review',
    proof: 'Try the synthetic-data demo',
    url: '/demos/portfolio-risk',
    outcomeEvidence: 'E4',
    mark: '02',
    visual: ['8+ hours → about 10 minutes', 'Time reported by Nolan; demo uses synthetic data'],
  },
  {
    slug: 'prestyj',
    name: 'Prestyj',
    category: 'Real estate · AI voice',
    title: 'Let prospects talk to an AI agent before they buy',
    proof: 'Visit the live Prestyj site',
    url: 'https://prestyj.com/#voice-title',
    outcomeEvidence: 'E1',
    mark: '03',
    visual: ['Live brokerage agent', 'Voice AI · Lead intake'],
  },
] as const

const PUBLIC_CODE = [
  {
    slug: 'ezcoder',
    repo: 'ezcoder',
    title: 'EZ Coder',
    badge: 'MIT licensed',
    description:
      'An AI coding tool I use to ship work. It can take jobs from a phone and sends completed work through a second-agent review.',
  },
  {
    slug: 'back2sleepnow-content-engine',
    repo: 'mom317',
    title: 'Back2SleepNow',
    badge: 'Public repository',
    description:
      'See the publishing pipeline, approval gate, and audit jobs behind a small brand’s site.',
  },
  {
    slug: 'prestyj',
    repo: 'Prestyj-website',
    title: 'Prestyj',
    badge: 'Public repository',
    description:
      'Explore the site behind the live brokerage agent and the ChatGPT/Codex-powered content workflow.',
  },
] as const

const FAQ = [
  {
    question: 'Does every workflow need AI?',
    answer:
      'No. Start with what slows the business down. Sometimes a form, a spreadsheet or a simple rule is cheaper and easier to keep running.',
  },
  {
    question: 'Can my team use it without you?',
    answer:
      'That is the point. I teach the team on their own workflow, write down how to run and spot-check it, and make the handoff part of the build.',
  },
  {
    question: 'How do you handle sensitive information?',
    answer:
      'Start with non-sensitive examples, keep access as narrow as possible, and agree on what can leave the business’s tools. I use read-only access where the job doesn’t need writes and human approval for consequential actions.',
  },
  {
    question: 'Can I see client code?',
    answer:
      'Where code is public, I link directly to it. Where it isn’t, I use a case study or a demo with synthetic data rather than exposing client records.',
  },
]

function Arrow({ external = false }: { external?: boolean }) {
  return <span aria-hidden="true">{external ? '↗' : '→'}</span>
}

export default function HomePage() {
  const projects = getProjects()
  const articles = getArticles()
  const workshop = articles.find((article) => `/writing/${article.slug}` === WORKSHOP)

  return (
    <div className={styles.portfolio}>
      <JsonLd
        data={graph({
          '@type': 'ProfilePage',
          '@id': `${SITE_URL}/#portfolio`,
          url: SITE_URL,
          name: SITE_TITLE,
          description: SITE_DESCRIPTION,
          mainEntity: { '@id': PERSON_ID },
        })}
      />
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.heroCopy}>
          <div className={styles.identity}>
            <Image
              src={OWNER_HEADSHOT}
              alt=""
              width={52}
              height={52}
              className={styles.identityPhoto}
            />
            <p className={styles.identityName}>
              <strong>Nolan Grout</strong>
              <span className={styles.kicker}>Independent AI builder</span>
            </p>
          </div>
          <h1 id="hero-title">
            Practical AI for the way your <em>business works.</em>
          </h1>
          <p className={styles.lede}>
            I build AI tools with business owners, then teach their teams how to run them. One real
            workflow at a time.
          </p>
          <div className={styles.actions}>
            <a className="btn btn-primary" href="#work">
              See what I’ve built <Arrow />
            </a>
            <a className="btn btn-quiet" href={GITHUB_URL}>
              GitHub <Arrow external />
            </a>
          </div>
        </div>
        <aside className={styles.spotlight} aria-labelledby="spotlight-title">
          <div className={styles.pass} aria-hidden="true">
            <span>NG / FIELD NOTES</span>
            <span>BUILD • TEACH • HAND OFF</span>
          </div>
          <div className={styles.spotlightCopy}>
            <p className={styles.pill}>
              <span className={styles.statusDot} /> Community teaching
            </p>
            <h2 id="spotlight-title">
              From building to <em>teaching.</em>
            </h2>
            <p>
              On September 15, 2026, I led a private AI workshop and Q&amp;A for dozens of
              small-business operators through the U.S. Chamber of Commerce Small Business Council.
            </p>
            <a className={styles.spotlightLink} href="#teaching">
              See the workshop recap <Arrow />
            </a>
          </div>
        </aside>
      </section>

      <section className={styles.section} id="how" aria-labelledby="how-title">
        <header className={`${styles.sectionHead} ${styles.center}`}>
          <p className={styles.kicker}>How I work</p>
          <h2 id="how-title">
            From one bottleneck to a tool <em>your team can use.</em>
          </h2>
        </header>
        <ol className={styles.process}>
          {PROCESS.map((step) => (
            <li key={step.title} className={styles.processCard}>
              <div className={styles.processGraphic}>
                <span className={styles.icon} aria-hidden="true">
                  {step.icon}
                </span>
                <span className={styles.kicker}>{step.label}</span>
                <ul>
                  {step.steps.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.section} id="work" aria-labelledby="work-title">
        <header className={styles.sectionHead}>
          <p className={styles.kicker}>Selected work</p>
          <h2 id="work-title">
            Real businesses. <em>Real workflows.</em>
          </h2>
          <p>What needed to change, what I built, and what you can inspect yourself.</p>
        </header>
        <div className={styles.cases}>
          {CASES.map((item) => {
            const project = projects.find((p) => p.slug === item.slug)
            if (!project) return null
            const proofUrl =
              'url' in item
                ? item.url
                : project.evidence.find((e) => e.public && e.id === item.outcomeEvidence)?.url
            return (
              <article key={item.slug} className={styles.caseCard}>
                <div className={styles.caseVisual} data-case={item.slug}>
                  <div className={styles.caseTop}>
                    <span>{item.name}</span>
                    <span>{item.mark} / 03</span>
                  </div>
                  <div className={styles.caseSignal}>
                    {item.visual.map((line) => (
                      <span key={line}>{line}</span>
                    ))}
                  </div>
                </div>
                <div className={styles.caseBody}>
                  <p className={styles.kicker}>{item.category}</p>
                  <h3>{item.title}</h3>
                  <p>
                    {project.outcomes.find((o) => o.evidence.includes(item.outcomeEvidence))?.text}
                  </p>
                  <div className={styles.caseActions}>
                    {proofUrl && (
                      <Link className={styles.inlineLink} href={proofUrl}>
                        {item.proof} <Arrow external={proofUrl.startsWith('https:')} />
                      </Link>
                    )}
                    <Link
                      className={styles.subLink}
                      href={`/work/${item.slug}`}
                      aria-label={`Read the case study: ${item.name}`}
                    >
                      Read the case study <Arrow />
                    </Link>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
        <div className={styles.moreWork}>
          {projects
            .filter((p) => !CASES.some((c) => c.slug === p.slug))
            .map((p) => (
              <Link key={p.slug} href={`/work/${p.slug}`}>
                {p.slug === 'amg-portal'
                  ? 'Anchor Mill Group'
                  : p.slug === 'easefolio'
                    ? 'Easefolio'
                    : p.title}{' '}
                <Arrow />
              </Link>
            ))}
          <Link href="/work">
            All projects <Arrow />
          </Link>
        </div>
      </section>

      <section
        className={`${styles.section} ${styles.teaching}`}
        id="teaching"
        aria-labelledby="teaching-title"
      >
        <div className={styles.workshopTicket}>
          <p className={styles.kicker}>
            <span className={styles.statusDot} /> Private session
          </p>
          <p className={styles.ticketTitle}>
            U.S. Chamber
            <br />
            of Commerce
          </p>
          <p>Small Business Council</p>
          <time dateTime="2026-09-15">September 15, 2026</time>
        </div>
        <div className={styles.sectionHead}>
          <p className={styles.kicker}>Workshops &amp; hands-on support</p>
          <h2 id="teaching-title">
            I teach the people <em>doing the work.</em>
          </h2>
          <p>
            I prepared the presentation, led the entire 30–40 minute session for dozens of
            small-business operators, and answered their questions directly.
          </p>
          <p>
            For a community workshop, I’d ask each business to bring one recurring task. Together
            we’d try it on non-sensitive examples, test the results, and leave with a workflow the
            team can run again.
          </p>
          {workshop && (
            <Link href={WORKSHOP} className={styles.inlineLink}>
              Read my account of the private session <Arrow />
            </Link>
          )}
        </div>
      </section>

      <section className={styles.section} id="code" aria-labelledby="code-title">
        <header className={styles.sectionHead}>
          <p className={styles.kicker}>Open source &amp; public code</p>
          <h2 id="code-title">
            Look under <em>the hood.</em>
          </h2>
          <p>
            Inspect the code on GitHub. For private client projects, see the public case studies and
            demos above instead.
          </p>
        </header>
        <ul className={styles.repos}>
          {PUBLIC_CODE.map((item) => (
            <li key={item.slug}>
              <a className={styles.repo} href={`${GITHUB_URL}/${item.repo}`}>
                <span className={styles.repoIcon} aria-hidden="true">
                  &lt;/&gt;
                </span>
                <span className={styles.repoBody}>
                  <span className={styles.repoTitle}>{item.title}</span>
                  <span className={styles.repoBadge}>{item.badge}</span>
                  <span className={styles.repoDescription}>{item.description}</span>
                </span>
                <Arrow external />
              </a>
            </li>
          ))}
        </ul>
        <a className="btn btn-primary" href={GITHUB_URL}>
          See all work on GitHub <Arrow external />
        </a>
      </section>

      <section className={styles.section} aria-labelledby="writing-title">
        <header className={styles.sectionHead}>
          <p className={styles.kicker}>Field notes</p>
          <h2 id="writing-title">
            What I learned <em>building it.</em>
          </h2>
        </header>
        <ul className={styles.writing}>
          {articles
            .filter((article) => article !== workshop)
            .slice(0, 3)
            .map((article) => (
              <li key={article.slug}>
                <ArticleCard article={article} />
              </li>
            ))}
        </ul>
        <Link href="/writing" className={styles.inlineLink}>
          All writing <Arrow />
        </Link>
      </section>

      <section className={`${styles.section} ${styles.faq}`} aria-labelledby="faq-title">
        <header className={styles.sectionHead}>
          <p className={styles.kicker}>Good questions</p>
          <h2 id="faq-title">
            Before we <em>build.</em>
          </h2>
        </header>
        <div>
          {FAQ.map(({ question, answer }) => (
            <details key={question}>
              <summary>
                {question}
                <span aria-hidden="true">+</span>
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className={styles.contact} id="contact" aria-labelledby="contact-title">
        <Image src={OWNER_HEADSHOT} alt="" width={64} height={64} className={styles.portrait} />
        <p className={styles.kicker}>Nolan Grout · Work with me</p>
        <h2 id="contact-title">
          What would you like <em>to make easier?</em>
        </h2>
        <div className={styles.actions}>
          <a className="btn btn-primary" href={`mailto:${OWNER_EMAIL}`}>
            Email Nolan <Arrow external />
          </a>
          <BookLink source="home-contact" className="btn btn-quiet" />
        </div>
      </section>
    </div>
  )
}
