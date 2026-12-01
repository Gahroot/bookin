import { Fragment, isValidElement, type ReactNode } from 'react'

interface CiteProps {
  ids: string[]
  nums: number[]
}

function Cite({ ids, nums }: CiteProps) {
  return (
    <sup className="live-cite" title={`Source: ${ids.join(', ')}`}>
      {[...new Set(nums)].join(',')}
    </sup>
  )
}

// Small, safe markdown subset for model replies: paragraphs, bullet/numbered lists, pipe tables, headings (###),
// **bold**, `code` and [links](https://…). Everything else renders as plain text (React escapes it).

// Evidence ids the agents cite, e.g. [F-P04-OCC-2610], [DOC-101], [E1], [harbor-kickoff@11:20],
// possibly several in one bracket ([E1, C2]). They render as small numbered markers.
const CITE =
  /\s*\[((?:[A-Z]{1,4}\d+|[A-Z][A-Z0-9]*(?:-[A-Za-z0-9]+)+|[a-z0-9][a-z0-9-]*@\d{1,2}:\d{2})(?:\s*[,;]\s*(?:[A-Z]{1,4}\d+|[A-Z][A-Z0-9]*(?:-[A-Za-z0-9]+)+|[a-z0-9][a-z0-9-]*@\d{1,2}:\d{2}))*)\](?!\()/

type Cites = Map<string, number>

function inline(text: string, key: string, cites: Cites = new Map()): ReactNode[] {
  const out: ReactNode[] = []
  const re = new RegExp(
    `\\*\\*([^*]+)\\*\\*|\`([^\`]+)\`|\\[([^\\]]+)\\]\\((https?:\\/\\/[^\\s)]+|\\/[^\\s)]*)\\)|${CITE.source}`,
    'g'
  )
  let last = 0
  let n = 0
  for (const m of text.matchAll(re)) {
    const at = m.index
    if (at > last) out.push(text.slice(last, at))
    const k = `${key}-${n++}`
    if (m[5] !== undefined) {
      const ids = m[5].split(/\s*[,;]\s*/)
      const nums = ids.map((id) => {
        const known = cites.get(id)
        if (known !== undefined) return known
        const n = cites.size + 1
        cites.set(id, n)
        return n
      })
      // Markers right next to each other merge into one ("1,2").
      const prev = out.at(-1)
      const merged =
        at === last && isValidElement<CiteProps>(prev) && prev.type === Cite
          ? { ids: [...prev.props.ids, ...ids], nums: [...prev.props.nums, ...nums] }
          : null
      if (merged) out[out.length - 1] = <Cite key={k} {...merged} />
      else out.push(<Cite key={k} ids={ids} nums={nums} />)
    } else if (m[1] !== undefined) out.push(<strong key={k}>{m[1]}</strong>)
    else if (m[2] !== undefined) out.push(<code key={k}>{m[2]}</code>)
    else if (m[3] !== undefined && m[4] !== undefined)
      out.push(
        <a
          key={k}
          href={m[4]}
          {...(m[4].startsWith('http') ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
        >
          {m[3]}
        </a>
      )
    last = at + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function Markdown({ text }: { text: string }) {
  const cites: Cites = new Map()
  const blocks = text
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n{2,}/)
  return (
    <>
      {blocks.map((block, b) => {
        const lines = block.split('\n').filter((l) => l.trim())
        const key = `b${b}`
        if (lines.length && lines.every((l) => /^\s*[-*•]\s+/.test(l)))
          return (
            <ul key={key}>
              {lines.map((l, i) => (
                <li key={i}>{inline(l.replace(/^\s*[-*•]\s+/, ''), `${key}-${i}`, cites)}</li>
              ))}
            </ul>
          )
        if (lines.length && lines.every((l) => /^\s*\d+[.)]\s+/.test(l)))
          return (
            <ol key={key}>
              {lines.map((l, i) => (
                <li key={i}>{inline(l.replace(/^\s*\d+[.)]\s+/, ''), `${key}-${i}`, cites)}</li>
              ))}
            </ol>
          )
        if (lines.length >= 2 && lines.every((l) => /^\s*\|.*\|\s*$/.test(l))) {
          const cells = (l: string) =>
            l
              .trim()
              .replace(/^\||\|$/g, '')
              .split('|')
              .map((c) => c.trim())
          const isRule = (l: string) => /^\s*\|?[\s:|-]+\|?\s*$/.test(l) && l.includes('-')
          const head = cells(lines[0] ?? '')
          const body = lines.slice(isRule(lines[1] ?? '') ? 2 : 1).map(cells)
          return (
            <div key={key} className="live-md-table">
              <table>
                <thead>
                  <tr>
                    {head.map((c, i) => (
                      <th key={i}>{inline(c, `${key}-h${i}`, cites)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {body.map((row, r) => (
                    <tr key={r}>
                      {row.map((c, i) => (
                        <td key={i}>{inline(c, `${key}-${r}-${i}`, cites)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        const first = lines[0] ?? ''
        if (/^#{1,4}\s+/.test(first) && lines.length === 1)
          return <h4 key={key}>{inline(first.replace(/^#{1,4}\s+/, ''), key, cites)}</h4>
        return (
          <p key={key}>
            {lines.map((l, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {inline(l.replace(/^#{1,4}\s+/, ''), `${key}-${i}`, cites)}
              </Fragment>
            ))}
          </p>
        )
      })}
    </>
  )
}
