import Link from 'next/link'
import { OWNER_EMAIL, SITE_URL } from '@/lib/site'

function advice(reasons: string[]): { title: string; body: string } {
  if (reasons.includes('not_established'))
    return {
      title: 'A build like this is too early for you.',
      body: 'I work with businesses that are already selling. Before that, your money is better spent finding customers. The free tools below can help in the meantime.',
    }
  if (reasons.includes('budget_below_minimum'))
    return {
      title: 'A custom build isn’t the right spend yet.',
      body: 'A build like mine costs more than the budget you picked, so a sales call would waste your time. Start with something you can use today. If the problem grows, come back.',
    }
  if (reasons.includes('budget_unknown'))
    return {
      title: 'Put a number on the problem first.',
      body: 'Multiply the hours lost each week by what an hour costs you, then by 52. Add the sales you lose. That is what the problem costs you in a year. Use it to decide what fixing it is worth, then update your budget answer.',
    }
  return {
    title: 'Bring in the person who decides.',
    body: 'The call works when the owner or an executive is on it, because they can say what the problem is worth. Send them this page. They can answer the same questions in about two minutes.',
  }
}

const LINKS = [
  {
    href: '/demos',
    title: 'Try the live demos',
    text: 'See what this kind of system does before you spend anything.',
  },
  {
    href: '/writing/first-chatgpt-workflow-for-a-small-business',
    title: 'Build your first ChatGPT workflow',
    text: 'A practical guide you can follow yourself.',
  },
  {
    href: 'https://www.komendly.com/tools/ad-maker',
    title: 'Free ad maker',
    text: 'Paste your website and get three ad drafts, no sign-up.',
  },
] as const

export function NextStep({
  firstName,
  reasons,
  onChange,
}: {
  firstName: string
  reasons: string[]
  onChange: () => void
}) {
  const { title, body } = advice(reasons)
  const share = `mailto:?subject=${encodeURIComponent('Worth a look for us?')}&body=${encodeURIComponent(`Nolan Grout builds systems that fix expensive operational problems. Could you answer these questions? ${SITE_URL}/book`)}`
  return (
    <div className="surface-card rounded-[var(--radius-card)] p-6 sm:p-10">
      <p className="eyebrow">Thanks, {firstName}. Your answers are saved.</p>
      <h2
        className="mt-2 text-2xl font-semibold outline-none"
        tabIndex={-1}
        ref={(el) => el?.focus()}
      >
        {title}
      </h2>
      <p className="mt-3 text-ink-muted">{body}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        {reasons.includes('not_decision_maker') && (
          <a href={share} className="btn btn-primary">
            Send them this page
          </a>
        )}
        <button type="button" className="btn btn-quiet" onClick={onChange}>
          Change my answers
        </button>
      </div>
      <ul className="mt-8 divide-y divide-line border-t border-line">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="block py-4 hover:text-action">
              <span className="font-medium">{l.title}</span>
              <span className="block text-sm text-ink-muted">{l.text}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-ink-muted">
        Think I’ve got this wrong? Email{' '}
        <a href={`mailto:${OWNER_EMAIL}`} className="text-action">
          {OWNER_EMAIL}
        </a>
        .
      </p>
    </div>
  )
}
