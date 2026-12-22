export interface Option {
  value: string
  label: string
  description?: string
}

// Values are read by the engine's qualification rule (engine/src/qualify.js) and the CRM.
export const PROBLEMS: Option[] = [
  { value: 'ai-agents', label: 'Leads and customers slip away' },
  { value: 'automation', label: 'Too much manual work' },
  { value: 'data-platform', label: 'Can’t get clear numbers' },
  { value: 'integrations', label: 'Systems don’t talk to each other' },
  { value: 'other', label: 'Something else' },
]

export const ROLES: Option[] = [
  { value: 'owner', label: 'Owner or founder' },
  { value: 'executive', label: 'Executive' },
  { value: 'manager', label: 'Manager' },
  { value: 'other', label: 'Other' },
]

export const REVENUES: Option[] = [
  { value: 'pre-revenue', label: 'Not selling yet' },
  { value: 'under-1m', label: 'Under $1M' },
  { value: '1m-5m', label: '$1M to $5M' },
  { value: '5m-20m', label: '$5M to $20M' },
  { value: '20m+', label: 'Over $20M' },
  { value: 'not-shared', label: 'Rather not say' },
]

export const TIMELINES: Option[] = [
  { value: 'asap', label: 'Right away' },
  { value: '1-3-months', label: 'In 1 to 3 months' },
  { value: 'exploring', label: 'Just looking' },
]

export const BUDGETS: Option[] = [
  { value: '25k+', label: '$25,000 or more' },
  { value: '10k-25k', label: '$10,000 to $25,000' },
  { value: 'under-10k', label: 'Under $10,000' },
  { value: 'not-sure', label: 'Not sure yet' },
]
