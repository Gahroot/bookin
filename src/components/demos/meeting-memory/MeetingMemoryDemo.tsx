'use client'

import { LiveChat } from '@/components/live/LiveChat'
import { RECORDED, SUGGESTIONS } from '@/lib/demos/meeting-memory'
import { MeetingMemoryCard } from './MeetingMemoryCards'

const GREETING =
  'Hi, I’m Meeting Memory. I’ve read every recorded meeting at Fernwick Marketing, a made-up 12-person agency: 14 meetings from 19 Oct to 24 Nov 2026. Ask what was promised, decided or worried about, who still owes what, or ask me to draft a recap email. Every answer points to the exact moment in the meeting.'

export function MeetingMemoryDemo() {
  return (
    <LiveChat
      slug="meeting-memory"
      agentName="Meeting Memory"
      agentRole="Answers from your meetings · cites every moment"
      greeting={GREETING}
      suggestions={SUGGESTIONS}
      recorded={RECORDED}
      renderUi={(_name, ui) => <MeetingMemoryCard ui={ui} />}
      placeholder="Ask about the meetings…"
      dataNote="Invented meetings"
    />
  )
}
