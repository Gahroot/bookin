import { ArticleCard, EmptyState } from '@/components/cards'
import { CtaBand } from '@/components/CtaBand'
import { JsonLd } from '@/components/JsonLd'
import { PageHeader } from '@/components/Section'
import { TagFilter } from '@/components/TagFilter'
import { ARTICLE_TYPE_LABEL, getArticles, type ArticleType } from '@/lib/content'
import { breadcrumbLd, graph } from '@/lib/jsonld'
import { pageMetadata } from '@/lib/seo'

export const metadata = pageMetadata({
  title: 'Writing: case studies and field notes on practical AI',
  description:
    'Case studies and practical guides on using AI at work, from a small business’s first workflow to source-backed tools for real estate.',
  path: '/writing',
  ogKey: 'page/writing',
})

const ORDER: ArticleType[] = ['case-study', 'article', 'field-note']

export default function WritingPage() {
  const articles = getArticles()
  const types = ORDER.filter((t) => articles.some((a) => a.type === t))
  return (
    <>
      <PageHeader
        eyebrow="Writing"
        title="Case studies and field notes"
        intro="What I built, what changed, and what to try in your own business."
      />
      <div className="rail mt-12">
        {articles.length === 0 ? (
          <EmptyState>The first case studies are being reviewed. Check back soon.</EmptyState>
        ) : (
          <TagFilter
            label="Filter by type"
            options={types.map((t) => ({ value: t, label: ARTICLE_TYPE_LABEL[t] }))}
          >
            <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {articles.map((a) => (
                <li key={a.slug} data-item data-tags={a.type}>
                  <ArticleCard article={a} headingLevel={2} />
                </li>
              ))}
            </ul>
          </TagFilter>
        )}
      </div>
      <div className="rail mt-24">
        <CtaBand source="writing" />
      </div>
      <JsonLd
        data={graph(
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Writing', path: '/writing' },
          ])
        )}
      />
    </>
  )
}
