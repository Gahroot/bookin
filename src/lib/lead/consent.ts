// The exact wording people agree to. Change CONSENT_VERSION whenever a word below changes:
// the version is stored with every inquiry as proof of what was shown.
export const CONSENT_VERSION = '2026-12-22'

export const CONSENT_TEXT = {
  sms: 'Yes, Nolan Grout may text me about this inquiry, including automated texts. How often varies. Message and data rates may apply. Reply STOP to stop or HELP for help.',
  call: 'Yes, Nolan Grout may call me about this inquiry, including calls from an AI voice assistant. I can ask to stop at any time.',
  note: 'Both are optional. You don’t need to agree to either one to work with me or book a call.',
} as const
