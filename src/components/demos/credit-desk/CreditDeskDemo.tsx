'use client'

import { useRef } from 'react'
import { LiveChat } from '@/components/live/LiveChat'
import { RECORDED } from '@/lib/demos/credit-desk/recorded'
import { SAMPLE_EMAILS } from '@/lib/demos/credit-desk/samples'
import { CreditDeskCard } from './CreditDeskCards'
import styles from './credit-desk.module.css'

const GREETING =
  'I’m the deal desk at Northgate Bridge Lending, a fictional bridge and mezzanine lender. Send me a broker email and I’ll pull out the deal, screen it against our illustrative credit box, run the numbers in plain code (the AI does no math), check comps and write a credit memo that cites its sources. A full run takes about half a minute, and each step’s card appears as it finishes. Pick a sample email above or paste your own (made-up numbers only).'

const SUGGESTIONS = [
  'What do you check on a deal?',
  'Which numbers does the AI calculate?',
] as const

export function CreditDeskDemo() {
  const host = useRef<HTMLDivElement>(null)

  /** Sends an email through LiveChat's own composer, so it behaves exactly like a pasted email. */
  const sendEmail = (text: string) => {
    const root = host.current
    const box = root?.querySelector('textarea')
    const form = box?.form
    if (!root || !box || !form) return
    if (root.querySelector('[aria-busy="true"]')) return
    // The prototype setter bypasses React's value tracking, so the input event updates LiveChat's draft.
    Reflect.set(HTMLTextAreaElement.prototype, 'value', text, box)
    box.dispatchEvent(new Event('input', { bubbles: true }))
    setTimeout(() => {
      form.requestSubmit()
    }, 0)
    root.querySelector('[data-live-demo]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div ref={host}>
      <section className={styles.picker} aria-label="Sample broker emails">
        <p className={styles.pickerHead}>
          Pick a sample broker email{' '}
          <span className={styles.pickerNote}>· about 30 seconds, live</span>
        </p>
        <div className={styles.pickerGrid}>
          {SAMPLE_EMAILS.map((e) => (
            <button
              key={e.id}
              type="button"
              className={styles.email}
              data-sample={e.id}
              onClick={() => {
                sendEmail(e.text)
              }}
            >
              <span className={styles.emailLabel}>{e.label}</span>
              <span className={styles.emailFrom}>{e.from}</span>
              <span className={styles.emailSubject}>{e.subject}</span>
              <span className={styles.emailBlurb}>{e.blurb}</span>
            </button>
          ))}
        </div>
      </section>
      <LiveChat
        slug="credit-desk"
        agentName="Northgate deal desk"
        agentRole="AI credit analyst · fictional lender"
        greeting={GREETING}
        suggestions={SUGGESTIONS}
        recorded={RECORDED}
        renderUi={(_name, ui) => <CreditDeskCard ui={ui} />}
        placeholder="Paste a broker email or ask a what-if…"
        dataNote="Synthetic deals"
      />
    </div>
  )
}
