// Synthetic data for the voice receptionist demo. Harborline Realty, its agents, its town and every
// listing are invented. Nothing here describes a real company, person or property.
import crypto from 'node:crypto';

export const TZ = 'America/New_York';

export const BROKERAGE = {
  name: 'Harborline Realty',
  town: 'Port Alder',
  office: '12 Front Street, Port Alder',
  hours: 'Monday to Saturday 9 AM to 6 PM, Sunday noon to 4 PM (Eastern)',
  areas: ['Harbor Point', 'Old Town', 'Birch Hill', 'Westlake'],
  synthetic: true,
};

export const AGENTS = {
  jordan: { id: 'jordan', name: 'Jordan Reyes', role: 'Buyer’s agent · condos, Harbor Point and Old Town', areas: ['Harbor Point', 'Old Town'] },
  marcus: { id: 'marcus', name: 'Marcus Bell', role: 'Buyer’s agent · family homes, Birch Hill and Westlake', areas: ['Birch Hill', 'Westlake'] },
  priya: { id: 'priya', name: 'Priya Shah', role: 'Listing specialist · sellers and home valuations', areas: [] },
  dana: { id: 'dana', name: 'Dana Whitfield', role: 'Managing broker · escalations', areas: [] },
};

export const LISTINGS = [
  { id: 'HL-101', address: '14 Linden Court', area: 'Birch Hill', type: 'house', status: 'active', price: 649000, beds: 3, baths: 2, sqft: 1780,
    yearBuilt: 1998, hoa: 0, taxes: 7900, agent: 'marcus', openHouse: 'Saturday 1 to 3 PM',
    highlights: ['updated kitchen with quartz counters', 'fenced backyard', 'two-car garage', 'walk to Birch Hill park'] },
  { id: 'HL-102', address: '220 Harbor Street, Unit 4B', area: 'Harbor Point', type: 'condo', status: 'active', price: 489000, beds: 2, baths: 2, sqft: 1120,
    yearBuilt: 2016, hoa: 410, taxes: 5200, agent: 'jordan', openHouse: null,
    highlights: ['water views from the living room', 'elevator building', 'one deeded parking space', 'in-unit laundry'] },
  { id: 'HL-103', address: '9 Orchard Lane', area: 'Westlake', type: 'house', status: 'active', price: 835000, beds: 4, baths: 3, sqft: 2450,
    yearBuilt: 2005, hoa: 0, taxes: 10400, agent: 'marcus', openHouse: 'Sunday noon to 2 PM',
    highlights: ['corner lot', 'first-floor home office', 'finished basement', 'new roof in 2024'] },
  { id: 'HL-104', address: '61 Mill Road', area: 'Old Town', type: 'house', status: 'pending', price: 574000, beds: 3, baths: 1.5, sqft: 1520,
    yearBuilt: 1924, hoa: 0, taxes: 6800, agent: 'jordan', openHouse: null,
    highlights: ['restored 1920s colonial', 'original hardwood floors', 'two blocks from the Old Town shops', 'accepting backup offers'] },
  { id: 'HL-105', address: '3 Ferry Lane, Unit 2', area: 'Harbor Point', type: 'condo', status: 'active', price: 329000, beds: 1, baths: 1, sqft: 760,
    yearBuilt: 2009, hoa: 290, taxes: 3600, agent: 'jordan', openHouse: null,
    highlights: ['steps from the ferry terminal', 'private balcony', 'storage unit included'] },
  { id: 'HL-106', address: '418 Ridge View Drive', area: 'Birch Hill', type: 'townhome', status: 'coming_soon', price: 612000, beds: 3, baths: 2.5, sqft: 1690,
    yearBuilt: 2021, hoa: 180, taxes: 7100, agent: 'marcus', openHouse: null,
    highlights: ['end-unit townhome', 'attached garage', 'rooftop deck', 'showings start in five days'] },
];

export const STATUS_LABEL = { active: 'Active', pending: 'Pending, accepting backup offers', coming_soon: 'Coming soon' };

export const PURPOSES = {
  showing: { label: 'Showing', minutes: 30, times: ['10:00', '11:30', '13:00', '14:30', '16:00', '17:30'] },
  listing_consultation: { label: 'Listing consultation', minutes: 45, times: ['09:30', '11:00', '14:00', '16:30', '18:00'] },
  buyer_consultation: { label: 'Buyer call with an agent', minutes: 20, times: ['09:00', '10:30', '12:30', '15:00', '17:00'] },
};

const hash = (s) => crypto.createHash('sha256').update(s).digest();

const ymdFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'short', day: 'numeric' });
const weekdayFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long' });

/** Calendar days in the brokerage's time zone, starting `from` days after `now`. */
export function upcomingDays(now = new Date(), count = 7, from = 1) {
  const out = [];
  for (let i = from; i < from + count; i++) {
    const d = new Date(now.getTime() + i * 86_400_000);
    out.push({ ymd: ymdFmt.format(d), label: dayFmt.format(d), weekday: weekdayFmt.format(d).toLowerCase() });
  }
  return out;
}

export function timeLabel(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function agentFor(purpose, listing) {
  if (purpose === 'listing_consultation') return AGENTS.priya;
  if (listing) return AGENTS[listing.agent];
  return AGENTS.jordan;
}

/** Deterministic open slots for one day: the same inputs always give the same calendar. */
export function slotsForDay(purpose, listing, day) {
  const p = PURPOSES[purpose];
  if (!p) return [];
  const key = listing ? listing.id : purpose;
  const isSunday = day.weekday === 'sunday';
  const times = p.times.filter((t) => !isSunday || (t >= '12:00' && t < '16:00'));
  const h = hash(`${key}|${day.ymd}`);
  const open = times.filter((_, i) => h[i] % 5 !== 0).slice(0, 3);
  const agent = agentFor(purpose, listing);
  return open.map((t) => ({ slot_id: `${key}|${day.ymd}|${t.replace(':', '')}`, day: day.label, time: timeLabel(t), agent: agent.name }));
}

export function confirmationCode(slotId) {
  return `HL-${hash(`confirm|${slotId}`).readUInt32BE(0).toString(36).toUpperCase().slice(0, 5)}`;
}

export const findListing = (id) => LISTINGS.find((l) => l.id.toLowerCase() === String(id || '').trim().toLowerCase()) || null;
