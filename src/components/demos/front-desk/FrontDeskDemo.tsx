'use client'

import { LiveChat } from '@/components/live/LiveChat'
import { RECORDED } from '@/lib/demos/front-desk/recorded'
import { FrontDeskCard } from './FrontDeskCards'

const GREETING =
  'Hi, I’m Nolan’s AI front desk. Tell me about your business and what eats up your week, and I’ll show you what Nolan could build for it. If it’s a fit, I can book you a 30-minute call with Nolan himself.'

const SUGGESTIONS = [
  'I run a 6-person plumbing company and we miss calls while we’re on jobs.',
  'My team keeps asking me the same questions about how we do things.',
  'I want my staff using ChatGPT but don’t know where to start.',
  'Can I book a call with Nolan this week?',
] as const

export function FrontDeskDemo() {
  return (
    <LiveChat
      slug="front-desk"
      agentName="Front desk"
      agentRole="Nolan’s AI assistant · books real calls"
      greeting={GREETING}
      suggestions={SUGGESTIONS}
      recorded={RECORDED}
      renderUi={(_name, ui, { latest }) => <FrontDeskCard ui={ui} latest={latest} />}
      placeholder="Tell me about your business…"
      dataNote="Real calendar"
    />
  )
}
