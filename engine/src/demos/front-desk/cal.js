// Nolan's public Cal.com event (30 min). Slots and bookings use Cal.com API v2, which needs no key for a public event type:
// GET /v2/slots (cal-api-version 2024-09-04) and POST /v2/bookings (cal-api-version 2026-02-25).
export const CAL_URL = 'https://cal.com/nolan-grout-nolan-grout-real-estate-y2trgn/30min';
export const CAL_USERNAME = 'nolan-grout-nolan-grout-real-estate-y2trgn';
export const CAL_EVENT_SLUG = '30min';
export const CAL_API = 'https://api.cal.com/v2';
export const DEFAULT_TZ = 'America/New_York';

export function validTz(tz) {
  if (typeof tz !== 'string' || !tz) return DEFAULT_TZ;
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return tz; } catch { return DEFAULT_TZ; }
}

/** YYYY-MM-DD of `date` in `tz`. */
export function ymd(date, tz) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
export function addDays(day, n) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function tzAbbr(date, tz) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' }).formatToParts(date).find((x) => x.type === 'timeZoneName');
  return p ? p.value : tz;
}
export const dayLabel = (date, tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long', month: 'short', day: 'numeric' }).format(date);
export const timeLabel = (date, tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(date);
function hourIn(date, tz) {
  return Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(date));
}

/** Real open slots from Cal.com: { 'YYYY-MM-DD': [Date, ...] } in `tz`. */
export async function fetchSlots({ start, end, tz, fetchImpl = fetch }) {
  const q = new URLSearchParams({ eventTypeSlug: CAL_EVENT_SLUG, username: CAL_USERNAME, start, end, timeZone: tz });
  const res = await fetchImpl(`${CAL_API}/slots?${q}`, { headers: { 'cal-api-version': '2024-09-04' }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Calendar unavailable (${res.status})`);
  const body = await res.json();
  const out = {};
  for (const [day, list] of Object.entries((body && body.data) || {})) {
    if (!Array.isArray(list)) continue;
    const dates = list.map((s) => new Date(s && s.start)).filter((d) => !Number.isNaN(d.getTime()));
    if (dates.length) out[day] = dates;
  }
  return out;
}

/** Up to `n` slots spread across the list (first, last and evenly between). */
export function spread(list, n) {
  if (list.length <= n) return list;
  return Array.from({ length: n }, (_, i) => list[Math.round((i * (list.length - 1)) / (n - 1))]);
}

const PARTS = { morning: [0, 12], afternoon: [12, 17], evening: [17, 24], any: [0, 24] };

export function pickDays(slots, { tz, part = 'any', days = 3, perDay = 4 }) {
  const [from, to] = PARTS[part] || PARTS.any;
  const out = [];
  for (const day of Object.keys(slots).sort()) {
    const list = slots[day].filter((d) => { const h = hourIn(d, tz); return h >= from && h < to; });
    if (!list.length) continue;
    out.push({ date: day, label: dayLabel(list[0], tz), slots: spread(list, perDay) });
    if (out.length >= days) break;
  }
  return out;
}

/** Cal.com accepts prefilled booking fields as query params on the public booking page. */
export function prefillUrl({ name, email, phone, notes, start, tz }) {
  const q = new URLSearchParams();
  if (name) q.set('name', name);
  if (email) q.set('email', email);
  if (phone) q.set('attendeePhoneNumber', phone);
  if (notes) q.set('notes', notes.slice(0, 900));
  if (start) {
    const d = new Date(start);
    if (!Number.isNaN(d.getTime())) { const day = ymd(d, tz); q.set('month', day.slice(0, 7)); q.set('date', day); q.set('slot', d.toISOString()); }
  }
  if (tz) q.set('timezone', tz);
  const s = q.toString();
  return s ? `${CAL_URL}?${s}` : CAL_URL;
}

/** E.164 for Cal.com's phone field; assumes a North American number when 10 digits are given. */
export function e164(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (String(phone || '').trim().startsWith('+')) return `+${digits}`;
  if (digits.length === 10) return `+1${digits}`;
  return `+${digits}`;
}

export async function createBooking({ name, email, phone, start, tz, notes, submissionId }, fetchImpl = fetch) {
  const body = {
    start: new Date(start).toISOString(), eventTypeSlug: CAL_EVENT_SLUG, username: CAL_USERNAME,
    attendee: { name, email, timeZone: tz, ...(phone ? { phoneNumber: e164(phone) } : {}), language: 'en' },
    bookingFieldsResponses: { notes: String(notes || '').slice(0, 1500) },
    metadata: { source: 'nolangrout.com front desk', ...(submissionId ? { submission_id: submissionId } : {}) },
  };
  const res = await fetchImpl(`${CAL_API}/bookings`, { method: 'POST', headers: { 'content-type': 'application/json', 'cal-api-version': '2026-02-25' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.status !== 'success') {
    const msg = json && json.error && json.error.message ? String(json.error.message) : `HTTP ${res.status}`;
    return { ok: false, error: msg.slice(0, 200) };
  }
  const d = json.data || {};
  return { ok: true, uid: d.uid || null, start: d.start || body.start, meetingUrl: d.meetingUrl || d.location || null };
}
