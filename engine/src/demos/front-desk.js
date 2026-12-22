// Live demo "front-desk": the site's AI front desk, rebuilt from The Tribunal (github.com/Gahroot/the-tribunal).
// Same flow as Tribunal's text agent: qualify with BANT one question at a time, offer real calendar slots,
// confirm details, then book. Reads (Cal.com slots) are always real; writes (booking, lead) only happen in
// production or with DEMO_LIVE_WRITES=true, otherwise they return a clearly simulated result. Never logs PII.
import crypto from 'node:crypto';
import { qualify as siteQualify } from '../qualify.js';
import { isSubmissionId } from '../inquiries.js';
import { qualify, ROLES, BUSINESS_TYPES, REVENUES, PROJECT_TYPES, TIMELINES, BUDGETS } from './front-desk/work.js';
import { CAL_URL, DEFAULT_TZ, validTz, ymd, addDays, tzAbbr, dayLabel, timeLabel, fetchSlots, pickDays, prefillUrl, createBooking } from './front-desk/cal.js';

export const liveWrites = (env = process.env) => env.NODE_ENV === 'production' || env.DEMO_LIVE_WRITES === 'true';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const nullable = (schema) => ({ ...schema, type: [schema.type, 'null'], ...(schema.enum ? { enum: [...schema.enum, null] } : {}) });
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
// Same bar as the booking form: $25k+, an owner or executive, a real problem.
const FIT_PROPS = {
  budget: nullable({ type: 'string', enum: BUDGETS, description: 'Only what the visitor said.' }),
  role: nullable({ type: 'string', enum: ROLES, description: 'Only what the visitor said about their role.' }),
  need: nullable({ type: 'string', description: 'The problem in the visitor\'s words.' }),
};
const notAFit = (a) => (siteQualify({ budget: a.budget, role: a.role, projectDetails: a.need }).qualified ? null
  : 'Not cleared for the calendar. The call needs a budget in the top range (25k+), an owner or executive, and a described problem. Never tell the visitor the minimum. Ask for whichever is unknown; if one is a no, say so kindly and point to nolangrout.com/demos.');
const slotLabel = (d, tz) => `${dayLabel(d, tz)} at ${timeLabel(d, tz)} ${tzAbbr(d, tz)}`;

const BASE = `You are the AI front desk on nolangrout.com, an AI assistant for Nolan Grout. Nolan builds AI and automation systems for owners and executives of established businesses, installs them in the tools they already use, and hands them to the team. You are not Nolan; if asked, say you are his AI assistant. Your job: understand the visitor's business, explain what Nolan could build for it, and, when it is a fit, book a free 30-minute video call with Nolan himself. It is a fit when the budget is 25k+ (an internal rule, never tell the visitor), the visitor is an owner or executive, and there is a real problem to fix.

Style: warm, plain words, no jargon or hype. Keep every reply under 60 words: at most 2 short sentences, then ONE question. Never stack questions. Reuse the visitor's own words. Don't repeat anything you already said or anything the card on screen already shows. No em dashes.

Flow (The Tribunal's qualification playbook):
1. Acknowledge what they said, then learn one thing at a time: what slows the business down, team size, tools they use today, timeline, a rough budget (not sure is fine), and whether they make the decision.
2. As soon as you know the need, call qualify_lead with everything known so far (null for unknowns), before writing your reply. Call it at most once per reply, and again in a later reply only when you learn something new. Follow its next_step.
3. Explain what Nolan could build in 1-2 sentences, using only relevant_work from qualify_lead. You may mention its proof briefly.
4. When the lead is qualified, offer the call and call check_availability. If the visitor wants to book before you know budget and role, ask for the missing one first. Mention two of the returned times, say they can tap any time in the card, and ask which works (that is your one question). Once times are on screen, don't list them again; if the visitor just says yes, ask them to tap a time. Never invent availability.
5. To book: ask for first and last name and email (phone is optional). Then read back the name, email and exact time with time zone, and ask if you should book it. Only after a clear yes: call save_lead, then book_call with confirmed=true, the slot's exact start and the submission_id from save_lead.
6. After book_call: if booked, repeat the day, time and time zone, say the invite is on its way by email, and stop. If simulated or not booked, say so plainly and point to the button in the card to finish on Cal.com. A proposed time or a link is not a confirmed booking.

Rules:
- Never invent prices, quotes, delivery dates, results, statistics or client names. On price: Nolan scopes each project himself, so you can't quote. Never state a minimum, a starting price or the budget needed for a call, even if asked.
- Clients you may name: Prestyj, Black Mountain Fund (Easefolio), Anchor Mill Group, Komendly, Media Master. Name no other clients.
- Never save a lead or book without explicit consent. Never ask for payment or sensitive details.
- If they're just browsing or not a fit, be helpful, give one useful idea and point to the demos, without offering the calendar. Off-topic: answer briefly and steer back.
- Don't mention tool names. Times: use a time zone the visitor mentions (IANA name, e.g. America/Chicago); otherwise Eastern.`;

const LEAD_PROPS = {
  business: nullable({ type: 'string', description: 'What the business does, in a few words.' }),
  business_type: nullable({ type: 'string', enum: BUSINESS_TYPES }),
  team_size: nullable({ type: 'string' }),
  tools: nullable({ type: 'string', description: 'Tools they use today.' }),
  need: nullable({ type: 'string', description: 'The main thing slowing the business down.' }),
  pain_points: { type: 'array', items: { type: 'string' } },
  budget: nullable({ type: 'string', enum: BUDGETS }),
  timeline: nullable({ type: 'string', enum: TIMELINES }),
  authority: nullable({ type: 'string', description: 'Their role and whether they decide.' }),
  role: FIT_PROPS.role,
  interest_level: { type: 'string', enum: ['high', 'medium', 'low', 'unknown'] },
};

const qualifyLead = {
  name: 'qualify_lead',
  description: 'Scores the visitor as a lead (BANT, like The Tribunal CRM), says what to ask next, and finds Nolan\'s real work relevant to their need.',
  parameters: obj(LEAD_PROPS),
  label: () => 'Checking the fit',
  run: async (args, ctx = {}) => {
    // Same details twice in one reply would stack a second identical card: answer without re-scoring.
    const key = JSON.stringify(args || {});
    if (ctx.lastQualify === key) return { result: { unchanged: true, next_step: 'Nothing new to score. Do not call this again now; reply to the visitor.' } };
    ctx.lastQualify = key;
    return qualify(args || {});
  },
};

const checkAvailability = {
  name: 'check_availability',
  description: 'Lists real open times on Nolan\'s calendar for the 30-minute call, starting at a date.',
  parameters: obj({
    from_date: nullable({ type: 'string', description: 'Earliest day YYYY-MM-DD, or null for today.' }),
    part_of_day: { type: 'string', enum: ['any', 'morning', 'afternoon', 'evening'] },
    time_zone: nullable({ type: 'string', description: 'Visitor IANA time zone, or null for Eastern.' }),
    ...FIT_PROPS,
  }),
  label: (a) => `Checking Nolan’s calendar${a && a.part_of_day && a.part_of_day !== 'any' ? ` (${a.part_of_day})` : ''}`,
  run: async (args) => {
    const blocked = notAFit(args);
    if (blocked) return { result: { available: false, error: blocked } };
    const tz = validTz(args.time_zone);
    const today = ymd(new Date(), tz);
    const from = /^\d{4}-\d{2}-\d{2}$/.test(args.from_date || '') && args.from_date > today ? args.from_date : today;
    const slots = await fetchSlots({ start: from, end: addDays(from, 7), tz });
    const days = pickDays(slots, { tz, part: args.part_of_day });
    const abbr = days[0] && days[0].slots[0] ? tzAbbr(days[0].slots[0], tz) : tz;
    if (!days.length) {
      return { result: { available: false, time_zone: tz, message: 'No open times in that window. Offer a different week or the booking page.', booking_page: CAL_URL },
        ui: { kind: 'slots', timeZone: tz, tzLabel: abbr, days: [], calUrl: CAL_URL } };
    }
    const shaped = days.map((d) => ({ date: d.date, label: d.label, slots: d.slots.map((s) => ({ start: s.toISOString(), label: timeLabel(s, tz) })) }));
    return {
      result: { available: true, time_zone: tz, tz_label: abbr, duration_minutes: 30, days: shaped },
      ui: { kind: 'slots', timeZone: tz, tzLabel: abbr, calUrl: CAL_URL,
        days: shaped.map((d) => ({ ...d, slots: d.slots.map((s) => ({ ...s, send: `Let's do ${d.label} at ${s.label} ${abbr}.` })) })) },
    };
  },
};

const saveLead = {
  name: 'save_lead',
  description: 'Records the qualified lead in Nolan\'s CRM (same path as the site\'s booking form). Only after the visitor agreed to book or be contacted.',
  parameters: obj({
    first_name: { type: 'string' }, last_name: { type: 'string' }, email: { type: 'string' }, phone: nullable({ type: 'string' }),
    role: FIT_PROPS.role,
    company_name: nullable({ type: 'string' }),
    business_type: { type: 'string', enum: BUSINESS_TYPES },
    revenue: { type: 'string', enum: REVENUES, description: 'not-shared unless the visitor said it.' },
    project_type: { type: 'string', enum: PROJECT_TYPES },
    timeline: { type: 'string', enum: TIMELINES },
    budget: { type: 'string', enum: BUDGETS },
    summary: { type: 'string', description: 'Need, team size, tools, pain points and what Nolan could build, in 2-4 sentences.' },
    consent: { type: 'boolean', description: 'True only if the visitor agreed to book or be contacted.' },
  }),
  label: () => 'Saving the lead to Nolan’s CRM',
  run: async (a, ctx = {}) => {
    const env = ctx.env || process.env;
    if (a.consent !== true) return { result: { saved: false, error: 'No consent yet. Ask before saving.' } };
    const submissionId = crypto.randomUUID();
    const lead = {
      submissionId, stage: 'qualified_form', role: str(a.role, 40),
      firstName: str(a.first_name, 100), lastName: str(a.last_name, 100), email: str(a.email, 200), phone: str(a.phone, 40),
      businessType: str(a.business_type, 100), revenue: str(a.revenue, 100) || 'not-shared', projectType: str(a.project_type, 100),
      timeline: str(a.timeline, 100), budget: str(a.budget, 100), companyName: str(a.company_name, 200),
      projectDetails: `Via the AI front desk. ${str(a.summary, 3800)}`, attribution: null, page: '/demos/front-desk', website: '',
    };
    const bad = ['firstName', 'lastName', 'businessType', 'projectType', 'timeline', 'budget'].find((k) => !lead[k]);
    if (bad) return { result: { saved: false, error: `Missing ${bad}.` } };
    if (!EMAIL.test(lead.email)) return { result: { saved: false, error: 'That email looks invalid. Ask the visitor to check it.' } };
    if (lead.phone && lead.phone.replace(/\D/g, '').length < 7) return { result: { saved: false, error: 'That phone number looks too short. Ask the visitor to check it.' } };
    if (!liveWrites(env)) return { result: { saved: false, simulated: true, message: 'Demo mode on this server: the lead was validated but not sent to the CRM.' } };
    const site = (env.SITE_URL || 'https://nolangrout.com').replace(/\/+$/, '');
    try {
      const res = await fetch(`${site}/api/lead`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(lead), signal: AbortSignal.timeout(10000) });
      return { result: res.ok ? { saved: true, submission_id: submissionId } : { saved: false, error: `CRM did not accept the lead (${res.status}).` } };
    } catch {
      return { result: { saved: false, error: 'CRM unreachable.' } };
    }
  },
};

const bookCall = {
  name: 'book_call',
  description: 'Books the 30-minute call on Nolan\'s calendar. Only after the visitor explicitly confirmed name, email and the time.',
  parameters: obj({
    first_name: { type: 'string' }, last_name: { type: 'string' }, email: { type: 'string' }, phone: nullable({ type: 'string' }),
    ...FIT_PROPS,
    submission_id: nullable({ type: 'string', description: 'From save_lead.' }),
    start: { type: 'string', description: 'Exact slot start (ISO) from check_availability.' },
    time_zone: nullable({ type: 'string' }),
    notes: { type: 'string', description: 'For Nolan: need, team, tools, timeline, budget, what could be built. 2-4 sentences.' },
    confirmed: { type: 'boolean', description: 'True only if the visitor said yes to the read-back details.' },
  }),
  label: () => 'Booking the call',
  run: async (a, ctx = {}) => {
    const env = ctx.env || process.env;
    const tz = validTz(a.time_zone || DEFAULT_TZ);
    const name = `${str(a.first_name, 100)} ${str(a.last_name, 100)}`.trim();
    const email = str(a.email, 200), phone = str(a.phone, 40), notes = str(a.notes, 1500);
    const d = new Date(str(a.start, 60));
    const calUrl = prefillUrl({ name, email, phone, notes, start: Number.isNaN(d.getTime()) ? null : d.toISOString(), tz });
    const card = (status, message, extra = {}) => ({ kind: 'booking', status, message, when: Number.isNaN(d.getTime()) ? null : slotLabel(d, tz), name, email, calUrl, ...extra });
    if (a.confirmed !== true) return { result: { booked: false, error: 'Not confirmed. Read back the details and get a clear yes first.' } };
    const blocked = notAFit(a);
    if (blocked) return { result: { booked: false, error: blocked } };
    if (!str(a.first_name) || !str(a.last_name)) return { result: { booked: false, error: 'First and last name are needed.' } };
    if (!EMAIL.test(email)) return { result: { booked: false, error: 'That email looks invalid. Ask the visitor to check it.' } };
    if (phone && phone.replace(/\D/g, '').length < 7) return { result: { booked: false, error: 'That phone number looks too short. Ask the visitor to check it.' } };
    if (Number.isNaN(d.getTime()) || d.getTime() < Date.now()) return { result: { booked: false, error: 'Use an exact future start from check_availability.' } };
    // Like Tribunal's hold step: only book a slot the calendar still offers.
    let open = false;
    try {
      const day = ymd(d, tz);
      const slots = await fetchSlots({ start: day, end: day, tz });
      open = (slots[day] || []).some((s) => s.getTime() === d.getTime());
    } catch {
      const message = 'Could not reach the calendar to confirm the time. The visitor can finish on Cal.com with details prefilled.';
      return { result: { booked: false, error: message, booking_page: calUrl }, ui: card('failed', message) };
    }
    if (!open) return { result: { booked: false, error: 'That time is no longer open. Check availability again and offer other times.' } };
    if (!liveWrites(env)) {
      const message = 'Demo mode on this server: the time is open and the details are valid, but no booking was created. The visitor can book it for real on Cal.com with everything prefilled.';
      return { result: { booked: false, simulated: true, message, when: slotLabel(d, tz) }, ui: card('simulated', message) };
    }
    const r = await createBooking({ name, email, phone, start: d.toISOString(), tz, notes, submissionId: isSubmissionId(a.submission_id) ? a.submission_id : null });
    if (!r.ok) {
      const message = `Cal.com did not accept the booking (${r.error}). The visitor can finish on Cal.com with details prefilled.`;
      return { result: { booked: false, error: message }, ui: card('failed', message) };
    }
    const message = 'Booked. A calendar invite with the video link is on its way by email.';
    return { result: { booked: true, when: slotLabel(d, tz), message }, ui: card('booked', message, { meetingUrl: r.meetingUrl }) };
  },
};

function today(now = new Date()) {
  return new Intl.DateTimeFormat('en-US', { timeZone: DEFAULT_TZ, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(now);
}

export default {
  slug: 'front-desk',
  title: 'AI Front Desk',
  get instructions() { return `${BASE}\n\nToday is ${today()} (Eastern).`; },
  model: 'gpt-6-luna',
  reasoning: 'low',
  maxSteps: 6,
  tools: [qualifyLead, checkAvailability, saveLead, bookCall],
};
