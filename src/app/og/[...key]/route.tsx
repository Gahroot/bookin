import { ImageResponse } from 'next/og'
import { ARTICLE_TYPE_LABEL, getArticles, getProjects } from '@/lib/content'
import { SITE_NAME } from '@/lib/site'

export const dynamic = 'force-static'

const PAGES: Record<string, { eyebrow: string; title: string }> = {
  home: { eyebrow: 'nolangrout.com', title: 'Practical AI for the way your business works' },
  work: { eyebrow: 'Work', title: 'Systems in production for real estate funds and operators' },
  writing: { eyebrow: 'Writing', title: 'Case studies and field notes on enterprise AI' },
  about: { eyebrow: 'About', title: 'Nolan Grout builds AI tools and teaches teams to use them' },
  book: { eyebrow: 'Book a call', title: 'Scope your AI system in 30 minutes' },
  demo: { eyebrow: 'Interactive demo', title: 'Rank my top 20 riskiest assets' },
  privacy: { eyebrow: 'Privacy', title: 'Cookieless analytics and lead handling' },
}

export function generateStaticParams(): { key: string[] }[] {
  return [
    ...Object.keys(PAGES).map((k) => ({ key: ['page', k] })),
    ...getArticles().map((a) => ({ key: ['writing', a.slug] })),
    ...getProjects().map((p) => ({ key: ['work', p.slug] })),
  ]
}

function resolve(key: string[]): { eyebrow: string; title: string } | null {
  const [kind, slug] = key
  if (!slug) return null
  if (kind === 'page') return PAGES[slug] ?? null
  if (kind === 'writing') {
    const a = getArticles().find((x) => x.slug === slug)
    return a ? { eyebrow: ARTICLE_TYPE_LABEL[a.type], title: a.title } : null
  }
  if (kind === 'work') {
    const p = getProjects().find((x) => x.slug === slug)
    return p ? { eyebrow: p.client, title: p.title } : null
  }
  return null
}

export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const { key } = await ctx.params
  const page = resolve(key)
  if (!page) return new Response('Not found', { status: 404 })
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        padding: 64,
        background:
          'radial-gradient(70% 70% at 95% 0%, rgba(125,123,255,0.47), transparent 70%), radial-gradient(60% 60% at 0% 100%, rgba(48,83,202,0.44), transparent 70%), #0c1021',
        color: '#f0f2ff',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 56,
          borderRadius: 40,
          background: 'rgba(19,26,53,0.72)',
          border: '1px solid rgba(255,255,255,0.12)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12)',
        }}
      >
        <div
          style={{ fontSize: 28, color: '#adb7ff', textTransform: 'uppercase', letterSpacing: 3 }}
        >
          {page.eyebrow}
        </div>
        <div
          style={{
            fontSize: page.title.length > 60 ? 54 : 66,
            fontWeight: 700,
            lineHeight: 1.1,
            letterSpacing: -1.5,
          }}
        >
          {page.title}
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 26,
            color: '#b9c1de',
          }}
        >
          <span>{SITE_NAME}</span>
          <span>nolangrout.com</span>
        </div>
      </div>
    </div>,
    { width: 1200, height: 630 }
  )
}
