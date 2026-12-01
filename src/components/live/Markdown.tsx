import { Fragment, type ReactNode } from 'react'

// Small, safe markdown subset for model replies: paragraphs, bullet/numbered lists, pipe tables, headings (###),
// **bold**, `code` and [links](https://…). Everything else renders as plain text (React escapes it).

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g
  let last = 0
  let n = 0
  for (const m of text.matchAll(re)) {
    const at = m.index
    if (at > last) out.push(text.slice(last, at))
    const k = `${key}-${n++}`
    if (m[1] !== undefined) out.push(<strong key={k}>{m[1]}</strong>)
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
                <li key={i}>{inline(l.replace(/^\s*[-*•]\s+/, ''), `${key}-${i}`)}</li>
              ))}
            </ul>
          )
        if (lines.length && lines.every((l) => /^\s*\d+[.)]\s+/.test(l)))
          return (
            <ol key={key}>
              {lines.map((l, i) => (
                <li key={i}>{inline(l.replace(/^\s*\d+[.)]\s+/, ''), `${key}-${i}`)}</li>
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
                      <th key={i}>{inline(c, `${key}-h${i}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {body.map((row, r) => (
                    <tr key={r}>
                      {row.map((c, i) => (
                        <td key={i}>{inline(c, `${key}-${r}-${i}`)}</td>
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
          return <h4 key={key}>{inline(first.replace(/^#{1,4}\s+/, ''), key)}</h4>
        return (
          <p key={key}>
            {lines.map((l, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {inline(l.replace(/^#{1,4}\s+/, ''), `${key}-${i}`)}
              </Fragment>
            ))}
          </p>
        )
      })}
    </>
  )
}
