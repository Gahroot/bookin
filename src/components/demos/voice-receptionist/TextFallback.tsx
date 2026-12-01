'use client'

import { LiveChat } from '@/components/live/LiveChat'
import { RECORDED } from '@/lib/demos/voice-receptionist/recorded'
import { ReceptionistCard } from './ReceptionistCards'

const GREETING =
  'Thanks for reaching Harborline Realty, I’m Ava, the brokerage’s AI assistant. Are you asking about one of our listings, or looking to buy or sell?'

const SUGGESTIONS = [
  'Do you have any 3-bedroom homes under $700k?',
  'Tell me about the condo on Harbor Street.',
  'I’m thinking of selling my house in Old Town. Can I meet with someone this week?',
  'Can I talk to a person?',
] as const

export function TextFallback() {
  return (
    <LiveChat
      slug="voice-receptionist"
      agentName="Ava"
      agentRole="AI receptionist · Harborline Realty (fictional)"
      greeting={GREETING}
      suggestions={SUGGESTIONS}
      recorded={RECORDED}
      renderUi={(_name, ui) => <ReceptionistCard ui={ui} interactive />}
      placeholder="Ask about a home, or say you want to buy or sell…"
      dataNote="Synthetic brokerage"
    />
  )
}
