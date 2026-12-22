// What the homepage and /demos show: live AI demos and the wall of systems Nolan has built.
// Plain descriptions only: outcomes and numbers belong in content/ with evidence (see AGENTS.md).

export interface LiveDemo {
  slug: string
  title: string
  /** The real app the demo is rebuilt from. */
  from: string
  mode: 'Voice' | 'Chat'
  blurb: string
  tryIt: string
}

export const LIVE_DEMOS: readonly LiveDemo[] = [
  {
    slug: 'front-desk',
    title: 'AI front desk',
    from: 'The Tribunal',
    mode: 'Chat',
    blurb:
      'Tell it about your business. It asks the right questions, explains what could help and, if it’s a fit, books a real call on my calendar.',
    tryIt: 'Talk to my front desk',
  },
  {
    slug: 'voice-receptionist',
    title: 'Voice receptionist',
    from: 'Prestyj',
    mode: 'Voice',
    blurb:
      'Call a brokerage’s AI receptionist from your browser. It answers, qualifies, books a showing and hands the agent a summary.',
    tryIt: 'Start a call',
  },
  {
    slug: 'ask-the-business',
    title: 'Ask the business',
    from: 'Triten OS',
    mode: 'Chat',
    blurb:
      'Ask a property company’s records anything. Every answer cites its source and date, and it says so when there’s no evidence.',
    tryIt: 'Ask a question',
  },
  {
    slug: 'meeting-memory',
    title: 'Meeting memory',
    from: 'DAVE',
    mode: 'Chat',
    blurb:
      '“What did we promise the client?” Answers come from a library of meeting transcripts, with the speaker and timestamp.',
    tryIt: 'Search the meetings',
  },
  {
    slug: 'credit-desk',
    title: 'Credit desk',
    from: 'Credit Desk kit',
    mode: 'Chat',
    blurb:
      'Drop in a broker email. Watch it pull out the deal, check it against policy, run the numbers and draft a cited credit memo.',
    tryIt: 'Underwrite a deal',
  },
]

export interface Built {
  name: string
  kind: 'Client system' | 'My product'
  sector: string
  what: string
  links: readonly { label: string; href: string }[]
}

const GH = 'https://github.com/Gahroot'

export const BUILT: readonly Built[] = [
  {
    name: 'Triten OS',
    kind: 'Client system',
    sector: 'Real estate',
    what: 'Executives ask ChatGPT or Claude plain questions and get ranked, cited answers from governed Yardi, Monday.com and SharePoint data.',
    links: [
      { label: 'Case study', href: '/work/triten-os' },
      { label: 'Live demo', href: '/demos/ask-the-business' },
    ],
  },
  {
    name: 'Easefolio · Black Mountain Fund',
    kind: 'Client system',
    sector: 'Fund management',
    what: 'Fund accounting, investor reporting and an AI assistant for fund managers and their investors.',
    links: [
      { label: 'Case study', href: '/work/easefolio' },
      { label: 'Free LPA Reader', href: 'https://easefolio.com/lpa' },
    ],
  },
  {
    name: 'Anchor Mill Group portal',
    kind: 'Client system',
    sector: 'Security advisory',
    what: 'One platform for client programs, with separate web and mobile portals for staff, delivery partners and clients.',
    links: [{ label: 'Case study', href: '/work/amg-portal' }],
  },
  {
    name: 'Sales & contract platform',
    kind: 'Client system',
    sector: 'Window & door manufacturer',
    what: 'Reps build quotes, customers e-sign, and won deals flow into commissions and payouts and sync to HubSpot.',
    links: [],
  },
  {
    name: 'Credit Desk',
    kind: 'Client system',
    sector: 'Lending',
    what: 'Broker emails become structured deals, policy checks, deterministic underwriting and cited credit memos.',
    links: [{ label: 'Live demo', href: '/demos/credit-desk' }],
  },
  {
    name: 'Fingertips',
    kind: 'Client system',
    sector: 'Real estate fund',
    what: 'Pulls a fund’s Monday.com, Yardi and SharePoint data into one database every night, so AI can answer from it and flag where sources disagree.',
    links: [{ label: 'Case study', href: '/work/triten-os' }],
  },
  {
    name: 'Loan lifecycle demo',
    kind: 'Client system',
    sector: 'Commercial lending',
    what: 'A working demo for a commercial real estate lender that takes a loan from application through approval, closing and servicing.',
    links: [],
  },
  {
    name: 'Back2SleepNow',
    kind: 'Client system',
    sector: 'Small brand · Content',
    what: 'Researched articles publish only after an automated gate checks every claim against its source.',
    links: [
      { label: 'Case study', href: '/work/back2sleepnow-content-engine' },
      { label: 'Code', href: `${GH}/mom317` },
    ],
  },
  {
    name: 'The Tribunal',
    kind: 'My product',
    sector: 'Sales · CRM',
    what: 'An AI CRM that captures leads, follows up by AI voice and text, books appointments and keeps a human in the loop.',
    links: [
      { label: 'Live demo', href: '/demos/front-desk' },
      { label: 'Code', href: `${GH}/the-tribunal` },
    ],
  },
  {
    name: 'Prestyj',
    kind: 'My product',
    sector: 'Real estate · Voice AI',
    what: 'AI agents for brokerages and owner-operators, including a voice agent prospects can talk to.',
    links: [
      { label: 'Live demo', href: '/demos/voice-receptionist' },
      { label: 'prestyj.com', href: 'https://prestyj.com' },
    ],
  },
  {
    name: 'Komendly',
    kind: 'My product',
    sector: 'Local business · Ads',
    what: 'An AI marketing team for local service businesses: it makes Meta lead ads from your website, runs them inside your budget and reports in plain words.',
    links: [
      { label: 'Free ad maker', href: 'https://www.komendly.com/tools/ad-maker' },
      { label: 'Code', href: `${GH}/Komendly` },
    ],
  },
  {
    name: 'Media Master',
    kind: 'My product',
    sector: 'Marketing studio',
    what: 'A desktop AI marketing studio: creative, evidence-backed posts, ads, social inboxes and publishing across nine networks.',
    links: [],
  },
  {
    name: 'DAVE',
    kind: 'My product',
    sector: 'Meetings',
    what: 'Cited chat over a whole library of meeting recordings, with people search, saved findings and exports.',
    links: [
      { label: 'Live demo', href: '/demos/meeting-memory' },
      { label: 'Code', href: `${GH}/dave` },
    ],
  },
  {
    name: 'BatchClip',
    kind: 'My product',
    sector: 'Video',
    what: 'Turns long videos into scored short clips with burned-in captions, including multi-camera shoots.',
    links: [{ label: 'Code', href: `${GH}/cliporous` }],
  },
  {
    name: 'Creative Director',
    kind: 'My product',
    sector: 'YouTube',
    what: 'Plans each video from real work, interviews me on camera, edits the long video and Shorts, and writes titles and descriptions.',
    links: [{ label: 'Code', href: `${GH}/creative-director` }],
  },
  {
    name: 'Intellygents',
    kind: 'My product',
    sector: 'Commercial real estate',
    what: 'A 90-day setup for real estate investment firms: connect Yardi, SharePoint and the rest, then ask portfolio questions and get cited answers.',
    links: [],
  },
  {
    name: 'Script generator',
    kind: 'My product',
    sector: 'Ad copywriting',
    what: 'Turns one business’s intake form into a batch of video ad scripts by mixing hooks, middles and calls to action.',
    links: [],
  },
  {
    name: 'YouTube research',
    kind: 'My product',
    sector: 'Content strategy',
    what: 'Compares my channel with competitors’ to decide which topics and titles to make next.',
    links: [],
  },
  {
    name: 'New Horizons',
    kind: 'My product',
    sector: 'AI research tools',
    what: 'Runs on your own machine: proposes ideas, tests them in a locked-down sandbox and remembers what worked, on a ChatGPT or Claude plan.',
    links: [{ label: 'Code', href: `${GH}/new-horizons` }],
  },
  {
    name: 'EZ Coder · EZ Motion',
    kind: 'My product',
    sector: 'Coding agent · co-built',
    what: 'An AI coding agent co-built with Ken Kai, with a video mode (EZ Motion) that makes short animated ads. I built Fleet, background test runs and the desktop app’s Goals.',
    links: [
      { label: 'Case study', href: '/work/ezcoder' },
      { label: 'Code', href: `${GH}/ezcoder` },
    ],
  },
]

export const FREE_TOOLS = [
  {
    name: 'Komendly ad maker',
    what: 'Paste your website and get your brand colors and three ad drafts, no sign-up.',
    href: 'https://www.komendly.com/tools/ad-maker',
  },
  {
    name: 'Easefolio LPA Reader',
    what: 'Upload a fund’s LPA and get fees, carry and hurdle terms with page citations.',
    href: 'https://easefolio.com/lpa',
  },
] as const
