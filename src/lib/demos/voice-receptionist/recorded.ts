import type { RecordedTurn } from '@/lib/live/stream'
import data from './recorded.json'

/** Real runs captured with scripts/record-demo.mjs, replayed if live AI is unavailable. */
export const RECORDED = data as unknown as readonly RecordedTurn[]
