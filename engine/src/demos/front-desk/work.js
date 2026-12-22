// Nolan's real work, used to explain what he could build, plus Tribunal-style BANT lead scoring.
// Scoring weights and the 60-point threshold mirror The Tribunal's backend (app/services/ai/qualification.py).
import { qualify as siteQualify, DECISION_ROLES } from '../../qualify.js';

export const TRIBUNAL_REPO = 'https://github.com/Gahroot/the-tribunal';

export const WORK = [
  {
    id: 'ai-receptionist', title: 'AI receptionist and follow-up', projectType: 'ai-agents',
    what: 'Answers calls, texts and website chats around the clock, asks the qualifying questions, books the appointment on your calendar and hands off to a person when it should.',
    proof: 'The Tribunal, Nolan’s AI CRM, captures leads, follows up by AI voice and SMS and books appointments. Prestyj runs AI voice agents for real estate teams.',
    source: TRIBUNAL_REPO,
    keywords: ['call', 'phone', 'missed', 'voicemail', 'after hours', 'after-hours', 'receptionist', 'answer', 'lead', 'follow up', 'follow-up', 'text', 'sms', 'book', 'appointment', 'schedul', 'inquir', 'quote request', 'front desk', 'customers wait', 'respond'],
  },
  {
    id: 'knowledge-assistant', title: 'Cited internal knowledge assistant', projectType: 'data-platform',
    what: 'Your team asks questions in plain English and gets answers drawn from your own documents and systems, with a citation for every fact.',
    proof: 'Black Mountain Fund runs an AI assistant on Easefolio. A real estate investment firm’s executives ask ChatGPT or Claude about their portfolio and get ranked, cited answers from Yardi, Monday.com and SharePoint data.',
    source: 'https://nolangrout.com/work/easefolio',
    keywords: ['question', 'docs', 'document', 'sop', 'policy', 'policies', 'knowledge', 'search', 'sharepoint', 'drive', 'notion', 'onboard', 'training manual', 'spreadsheet', 'report', 'data', 'find', 'look up', 'lookup', 'yardi', 'monday'],
  },
  {
    id: 'content-engine', title: 'Content engine', projectType: 'automation',
    what: 'Researches, drafts and fact-checks articles from your real work. Nothing publishes unless every claim passes a source check.',
    proof: 'A consumer health brand publishes researched, fact-checked articles with an automated gate in place of an editor, built by Nolan.',
    source: 'https://nolangrout.com/work/back2sleepnow-content-engine',
    keywords: ['content', 'blog', 'seo', 'marketing', 'post', 'social', 'newsletter', 'article', 'traffic', 'writing', 'google'],
  },
  {
    id: 'crm-portal', title: 'Custom CRM or client portal', projectType: 'full-stack',
    what: 'One place for leads, clients, partners and follow-ups instead of spreadsheets, inboxes and sticky notes.',
    proof: 'Anchor Mill Group runs its security and due-diligence programs from one platform with separate portals for staff, partners and clients. The Tribunal is Nolan’s own AI CRM.',
    source: 'https://nolangrout.com/work/amg-portal',
    keywords: ['crm', 'spreadsheet', 'excel', 'pipeline', 'client', 'portal', 'track', 'scattered', 'inbox', 'hubspot', 'salesforce', 'jobber', 'servicetitan', 'housecall', 'sticky', 'whiteboard', 'paper'],
  },
  {
    id: 'document-memo', title: 'Document-to-memo workflow', projectType: 'automation',
    what: 'Turns incoming emails, PDFs and statements into a first-draft memo or summary that your team reviews and approves.',
    proof: 'Nolan builds these for real estate finance teams, where broker emails and deal documents become a first-draft memo an analyst checks.',
    source: 'https://nolangrout.com/work',
    keywords: ['pdf', 'paperwork', 'invoice', 'contract', 'proposal', 'memo', 'statement', 'email', 'intake', 'underwrit', 'estimate', 'quote', 'summar', 'review', 'forms'],
  },
  {
    id: 'chatgpt-workshop', title: 'ChatGPT rollout workshop', projectType: 'consulting',
    what: 'A hands-on session that gets your team using ChatGPT on one real task each, with simple rules for what stays private.',
    proof: 'Nolan led a practical AI workshop for the U.S. Chamber of Commerce Small Business Council.',
    source: 'https://nolangrout.com/writing/us-chamber-small-business-ai-workshop',
    keywords: ['chatgpt', 'training', 'learn', 'workshop', 'adopt', 'staff', 'employees', 'how to use', 'not sure', 'getting started', 'where to start', 'team use'],
  },
];

export const BUSINESS_TYPES = ['real-estate', 'agency', 'saas', 'ecommerce', 'services', 'other'];
export const REVENUES = ['pre-revenue', '0-100k', '100k-500k', '500k-1m', '1m-5m', '5m+', 'not-shared'];
export const PROJECT_TYPES = ['ai-agents', 'data-platform', 'automation', 'integrations', 'full-stack', 'consulting'];
export const TIMELINES = ['asap', '1-2-weeks', '1-month', '1-3-months', 'exploring'];
export const BUDGETS = ['under-1k', '1k-5k', '5k-10k', '10k-25k', '25k+', 'not-sure'];

export const ROLES = ['owner', 'executive', 'manager', 'other'];

const WEIGHTS = { budget: 25, authority: 20, need: 20, timeline: 15, interestHigh: 15, interestMedium: 8, painPoint: 3 };
export const THRESHOLD = 60;

/** Ranks Nolan's work by keyword overlap with what the visitor said. */
export function matchWork(text, limit = 2) {
  const t = String(text || '').toLowerCase();
  const ranked = WORK.map((w, i) => ({ w, i, hits: w.keywords.filter((k) => t.includes(k)).length }))
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.i - b.i);
  // A second idea only when it's nearly as relevant: one stray keyword shouldn't put it on the card.
  const top = ranked[0] ? ranked[0].hits : 0;
  return ranked.filter((x, i) => i === 0 || x.hits >= Math.max(2, Math.ceil(top / 2))).slice(0, limit).map((x) => x.w);
}

const QUESTIONS = {
  need: 'what slows the business down most each week',
  team_size: 'how many people are on the team',
  tools: 'which tools they use today (phone system, CRM, spreadsheets, booking app)',
  timeline: 'when they would want something running',
  budget: 'a rough budget range, fine to say not sure',
  authority: 'whether they make the call on this or someone else weighs in',
};

/** BANT score in the shape of The Tribunal's lead qualification. */
export function scoreLead(p) {
  const pains = Array.isArray(p.pain_points) ? p.pain_points.filter((x) => typeof x === 'string' && x.trim()) : [];
  let score = 0;
  if (p.budget) score += p.budget === 'not-sure' ? 10 : WEIGHTS.budget;
  if (p.authority) score += WEIGHTS.authority;
  if (p.need) score += WEIGHTS.need;
  if (p.timeline) score += p.timeline === 'exploring' ? 5 : WEIGHTS.timeline;
  if (p.interest_level === 'high') score += WEIGHTS.interestHigh;
  else if (p.interest_level === 'medium') score += WEIGHTS.interestMedium;
  score += Math.min(pains.length, 5) * WEIGHTS.painPoint;
  score = Math.min(100, score);
  const missing = Object.keys(QUESTIONS).filter((k) => !p[k]);
  return { score, qualified: score >= THRESHOLD, missing, pains };
}

export function qualify(p) {
  const { score, qualified: scored, missing, pains } = scoreLead(p);
  // The calendar follows the same rule as the booking form (../../qualify.js), whatever the score.
  const fit = siteQualify({ budget: p.budget, role: p.role, revenue: p.revenue, projectDetails: p.need });
  const qualified = scored && fit.qualified;
  const matches = matchWork([p.need, p.business, p.tools, ...pains].filter(Boolean).join(' '));
  const next = missing[0];
  return {
    result: {
      lead_score: score, threshold: THRESHOLD, qualified,
      still_unknown: missing,
      next_step: qualified ? 'Qualified: offer a 30-minute call with Nolan and check availability.'
        : p.budget && p.budget !== '25k+' && p.budget !== 'not-sure' ? 'Not a fit for the call: a custom build costs more than their budget. Say so kindly without naming a minimum, do not offer times, and give one useful idea plus the free tools and demos on nolangrout.com/demos.'
        : p.role && !DECISION_ROLES.has(p.role) ? 'The call needs an owner or executive. Suggest they share nolangrout.com/book with that person. Do not offer times.'
        : next ? `Ask next, in one short question: ${QUESTIONS[next]}.` : 'Ask what budget range they have in mind and whether they are the owner or an executive. Do not name a minimum. Offer times only for a 25k+ budget and an owner or executive.',
      suggested_project_type: matches[0] ? matches[0].projectType : 'consulting',
      relevant_work: matches.map((w) => ({ id: w.id, title: w.title, what_nolan_could_build: w.what, proof: w.proof })),
    },
    ui: {
      kind: 'lead', score, threshold: THRESHOLD, qualified,
      signals: [
        { key: 'need', label: 'Need', value: p.need || null },
        { key: 'team_size', label: 'Team', value: p.team_size || null },
        { key: 'tools', label: 'Tools today', value: p.tools || null },
        { key: 'timeline', label: 'Timeline', value: p.timeline || null },
        { key: 'budget', label: 'Budget', value: p.budget || null },
        { key: 'authority', label: 'Decision maker', value: p.authority || null },
      ],
      matches: matches.map((w) => ({ id: w.id, title: w.title, what: w.what, source: w.source })),
    },
    citations: matches.map((w) => ({ id: w.id, title: w.title, quote: w.proof, source: w.source })),
  };
}
