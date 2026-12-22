import Image from 'next/image'
import Link from 'next/link'
import { ArticleCard } from '@/components/cards'
import { JsonLd } from '@/components/JsonLd'
import { BookLink } from '@/components/links'
import { getArticles, getProjects } from '@/lib/content'
import { Reel } from '@/components/Reel'
import { BUILT, FREE_TOOLS, LIVE_DEMOS } from '@/lib/showcase'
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
    title: 'Put a number on it',
    label: 'Find the leak',
    icon: '◎',
    steps: ['The hours it takes', 'The sales it loses', 'What fixed looks like'],
    text: 'We start with what the problem costs you today. If it isn’t worth a build, or a simple rule would fix it, I’ll say so.',
  },
  {
    title: 'I build it for you',
    label: 'Fix it',
    icon: '✳',
    steps: [
      'In the tools you already use',
      'Tested on your real work',
      'A person approves the big calls',
    ],
    text: 'I design it, build it and connect it. Your team shares examples and feedback. They don’t have to run a software project.',
  },
  {
    title: 'Your team takes over',
    label: 'Make it last',
    icon: '↗',
    steps: ['Hands-on training', 'A short playbook', 'Ongoing support if you want it'],
    text: 'I train the people who use it and write down how to run and check it. I can stay on to maintain and improve it.',
  },
]

const FIT = [
  {
    title: 'A good fit',
    items: [
      'You own or run an established business',
      'One problem already costs you real money or hours every month',
      'You want it built for you, in the systems you have',
    ],
  },
  {
    title: 'Not a fit',
    items: [
      'You want a course or a cheap tool. Try the free ones on this page',
      'You want AI, but can’t name the problem yet',
      'Nobody on your side can decide or give me real examples',
    ],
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
    proof: 'Try the live demo',
    url: '/demos/ask-the-business',
    outcomeEvidence: 'E4',
    mark: '02',
    visual: [
      '8+ hours → about 10 minutes',
      'My before-and-after timing; the demo uses synthetic data',
    ],
  },
  {
    slug: 'prestyj',
    name: 'Prestyj',
    category: 'Real estate · AI voice',
    title: 'Let prospects talk to an AI agent before they buy',
    proof: 'Talk to the voice agent',
    url: '/demos/voice-receptionist',
    outcomeEvidence: 'E1',
    mark: '03',
    visual: ['Live brokerage agent', 'Voice AI · Lead intake'],
  },
] as const

const PUBLIC_CODE = [
  {
    repo: 'the-tribunal',
    title: 'The Tribunal',
    badge: 'AI CRM',
    description:
      'Lead capture, AI voice and text follow-up, booking and a human-in-the-loop dashboard.',
  },
  {
    repo: 'Komendly',
    title: 'Komendly',
    badge: 'Paid SaaS',
    description:
      'An AI marketing team for local businesses: ads from your website, run inside your budget.',
  },
  {
    repo: 'dave',
    title: 'DAVE',
    badge: 'Meetings',
    description:
      'Cited answers from a full library of meeting recordings, with findings and exports.',
  },
  {
    repo: 'cliporous',
    title: 'BatchClip',
    badge: 'Desktop app',
    description: 'Long-form video in, captioned short clips out, scored by AI.',
  },
  {
    repo: 'creative-director',
    title: 'Creative Director',
    badge: 'Desktop app',
    description:
      'Plans, interviews, edits and publishes my YouTube videos on a ChatGPT subscription.',
  },
  {
    repo: 'mom317',
    title: 'Back2SleepNow',
    badge: 'Content engine',
    description:
      'The publishing pipeline, fact-check gate and audit jobs behind a small brand’s site.',
  },
  {
    repo: 'Prestyj-website',
    title: 'Prestyj',
    badge: 'Website',
    description: 'The site behind the live brokerage voice agent and its content workflow.',
  },
] as const

const FAQ = [
  {
    question: 'What does it cost?',
    answer:
      'It depends on the problem. I scope each project after we’ve worked out what the problem costs you, and you approve the scope and price before I build.',
  },
  {
    question: 'How much of my team’s time will it take?',
    answer:
      'I need someone who knows the work, real examples to test on, and one person who can decide. I handle the design, the build and the connections to your tools.',
  },
  {
    question: 'Does every workflow need AI?',
    answer:
      'No, and I’ll tell you when it doesn’t. Sometimes a form, a spreadsheet or a simple rule is the right fix. But AI is also how I build those simple tools fast: the form, the automation or the small internal app you need can be ready in days instead of months.',
  },
  {
    question: 'Can I try what you build before we talk?',
    answer:
      'Yes. The live demos on this site run real AI on made-up data, rebuilt from apps I’ve shipped. Open “under the hood” on any answer to see every step the AI took.',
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
            Fix the problem that <em>costs you most.</em>
          </h1>
          <p className={styles.lede}>
            I work with owners and executives of established businesses. I find where the money and
            hours are leaking, build the system that stops it, and hand it to your team.
          </p>
          <div className={styles.actions}>
            <BookLink source="home-hero">Tell me the problem</BookLink>
            <a className="btn btn-quiet" href="#demos">
              Try a live demo <Arrow />
            </a>
          </div>
          <p className={styles.proofLine}>
            Led an AI session for the U.S. Chamber of Commerce Small Business Council ·{' '}
            <a href={GITHUB_URL}>Code on GitHub</a>
          </p>
        </div>
        <aside className={styles.spotlight} aria-labelledby="spotlight-title">
          <div className={styles.pass} aria-hidden="true">
            <span>NG / FIELD NOTES</span>
            <span>BUILD • TEACH • HAND OFF</span>
          </div>
          <div className={styles.spotlightCopy}>
            <p className={styles.pill}>
              <span className={styles.statusDot} /> Live AI · running now
            </p>
            <h2 id="spotlight-title">
              Don’t take my word for it. <em>Try it.</em>
            </h2>
            <p>Five working demos rebuilt from apps I’ve shipped. Real AI, made-up data.</p>
            <ul className={styles.spotlightDemos}>
              {LIVE_DEMOS.map((d) => (
                <li key={d.slug}>
                  <Link href={`/demos/${d.slug}`}>
                    <span>{d.title}</span>
                    <span className={styles.modeTag}>{d.mode}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </section>

      <section className={styles.section} id="how" aria-labelledby="how-title">
        <header className={`${styles.sectionHead} ${styles.center}`}>
          <p className={styles.kicker}>How I work</p>
          <h2 id="how-title">
            I do the building. <em>You get the result.</em>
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
        <div className={styles.fit}>
          {FIT.map((side) => (
            <div key={side.title}>
              <h3>{side.title}</h3>
              <ul>
                {side.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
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
      </section>

      <section className={styles.section} id="demos" aria-labelledby="demos-title">
        <header className={styles.sectionHead}>
          <p className={styles.kicker}>Live demos</p>
          <h2 id="demos-title">
            Real AI you can <em>talk to.</em>
          </h2>
          <p>
            Each one is rebuilt from an app I’ve shipped, running on made-up data. Open “under the
            hood” to see every question it asked the data, every tool it used and where each answer
            came from.
          </p>
        </header>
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
                  {d.tryIt} <Arrow />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className={styles.freeTools}>
          <p className={styles.wallKind}>Free tools from my products, open to anyone</p>
          <ul>
            {FREE_TOOLS.map((t) => (
              <li key={t.href}>
                <a href={t.href}>
                  <strong>
                    {t.name} <Arrow external />
                  </strong>
                  <span>{t.what}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.section} id="built" aria-labelledby="built-title">
        <header className={styles.sectionHead}>
          <p className={styles.kicker}>Everything I’ve built</p>
          <h2 id="built-title">
            Systems running <em>in real businesses.</em>
          </h2>
          <p>
            Client systems I built for businesses, and products I built and run myself. Where code
            is public, it’s linked. Where it isn’t, there’s a case study or a live demo instead.
          </p>
        </header>
        {(['Client system', 'My product'] as const).map((kind) => (
          <div key={kind} className={styles.wallGroup}>
            <h3 className={styles.wallKind}>
              {kind === 'Client system' ? 'Built for businesses' : 'My own products'}
            </h3>
            <ul className={styles.wall}>
              {BUILT.filter((b) => b.kind === kind).map((b) => (
                <li key={b.name} className={styles.wallCard}>
                  <p className={styles.wallSector}>{b.sector}</p>
                  <h4>{b.name}</h4>
                  <p>{b.what}</p>
                  {b.links.length > 0 && (
                    <p className={styles.wallLinks}>
                      {b.links.map((l) => (
                        <Link key={l.href} href={l.href}>
                          {l.label} <Arrow external={l.href.startsWith('https:')} />
                        </Link>
                      ))}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <Link href="/work" className={styles.inlineLink}>
          All case studies <Arrow />
        </Link>
      </section>

      <section className={styles.section} id="reel" aria-labelledby="reel-title">
        <header className={styles.sectionHead}>
          <p className={styles.kicker}>See it working</p>
          <h2 id="reel-title">
            Video and ads, <em>made by my tools.</em>
          </h2>
          <p>
            Real output from the creative products: ads from Komendly and EZ Motion, and a video
            planned and edited by Creative Director.
          </p>
        </header>
        <Reel />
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
            I run the same kind of hands-on session for teams: everyone brings a task they repeat
            every week, and you leave with workflows your team can keep running.
          </p>
          {workshop && (
            <Link href={WORKSHOP} className={styles.inlineLink}>
              Read my account of the session <Arrow />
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
            Inspect the code on GitHub. Client systems stay private, so those have case studies and
            live demos instead.
          </p>
        </header>
        <ul className={styles.repos}>
          {PUBLIC_CODE.map((item) => (
            <li key={item.repo}>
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
          What’s it costing you <em>to leave it?</em>
        </h2>
        <div className={styles.actions}>
          <BookLink source="home-contact">Tell me the problem</BookLink>
          <Link className="btn btn-quiet" href="/demos/front-desk">
            Or talk to my AI front desk <Arrow />
          </Link>
          <a className="btn btn-quiet" href={`mailto:${OWNER_EMAIL}`}>
            Email <Arrow external />
          </a>
        </div>
      </section>
    </div>
  )
}
