'use client'

import { useState } from 'react'
import { LiveChat } from '@/components/live/LiveChat'
import { RECORDED } from '@/lib/demos/ask-the-business/recorded'
import { ROLES, withRole, type RoleKey } from '@/lib/demos/ask-the-business/ui'
import { AskCard } from './AskCards'
import styles from './ask-the-business.module.css'

const GREETING =
  'Hi, I answer questions about Harborline Property Group (a made-up company) from its rent rolls, financials, loans, leases, work orders and documents. Every figure comes with its source, and I’ll tell you when there’s no record. Today in this dataset is 30 Nov 2026.'

export const SUGGESTIONS = [
  'Which assets should I worry about and who manages them?',
  'What was Fable Commons occupancy in August, and did that number change?',
  'When does the Mirage Works loan mature?',
  'What is the Greenleaf lease expiry?',
] as const

export function AskTheBusinessDemo() {
  const [role, setRole] = useState<RoleKey>('asset_manager')
  const current = ROLES.find((r) => r.key === role) ?? ROLES[0]
  return (
    <div className={styles.demo}>
      <div className={styles.roles} role="radiogroup" aria-label="Ask as">
        <span className={styles.rolesLabel}>Ask as</span>
        {ROLES.map((r) => (
          <button
            key={r.key}
            type="button"
            role="radio"
            aria-checked={r.key === role}
            className={styles.roleBtn}
            onClick={() => {
              setRole(r.key)
            }}
          >
            {r.name}
          </button>
        ))}
        <p className={styles.roleNote}>
          {current?.sees} Same question, different role, different answer: the rules are enforced in
          the data tools, not just asked of the AI. Switching starts a fresh conversation.
        </p>
      </div>
      <LiveChat
        key={role}
        slug="ask-the-business"
        agentName="Ask the Business"
        agentRole={`Harborline Property Group · ${current?.name ?? 'Asset Manager'} view`}
        greeting={GREETING}
        suggestions={SUGGESTIONS}
        transformMessage={(m) => withRole(role, m)}
        recorded={RECORDED}
        renderUi={(_name, ui) => <AskCard ui={ui} />}
        placeholder="Ask about a property, lease or document…"
        dataNote="Synthetic company"
      />
    </div>
  )
}
