// Fixed-point decimal math on BigInt (18 decimal places). Money and ratios never touch binary floating point
// until the final, rounded value is handed to JSON. Half-up rounding, like the Credit Desk kit's decimal engine.
const SCALE = 10n ** 18n;
const DP = 18;

const pow10 = (n) => 10n ** BigInt(n);
const abs = (x) => (x < 0n ? -x : x);

/** Parses a number or numeric string into a scaled BigInt. Numbers go through a fixed 15-dp string, so 0.077 stays 0.077. */
export function dec(v) {
  if (typeof v === 'bigint') return v;
  if (v && typeof v === 'object' && typeof v.raw === 'bigint') return v.raw;
  let s = typeof v === 'number' ? (Number.isFinite(v) ? v.toFixed(15) : NaN) : String(v ?? '0').trim();
  if (typeof s !== 'string' || !/^-?\d+(\.\d+)?$/.test(s)) throw new Error(`not a decimal: ${v}`);
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  const [int, frac = ''] = s.split('.');
  const f = (frac + '0'.repeat(DP + 1)).slice(0, DP + 1); // one guard digit for rounding
  let raw = BigInt(int) * SCALE + BigInt(f.slice(0, DP));
  if (Number(f[DP]) >= 5) raw += 1n;
  return neg ? -raw : raw;
}

// Signed integer division rounding half away from zero.
function divRound(n, d) {
  const q = n / d, r = n % d;
  if (abs(r) * 2n >= abs(d)) return q + ((n < 0n) !== (d < 0n) ? -1n : 1n);
  return q;
}

export const add = (...xs) => xs.reduce((a, b) => a + dec(b), 0n);
export const sub = (a, b) => dec(a) - dec(b);
export const mul = (a, b) => divRound(dec(a) * dec(b), SCALE);
export const div = (a, b) => {
  const d = dec(b);
  if (d === 0n) throw new Error('division by zero');
  return divRound(dec(a) * SCALE, d);
};
export function powInt(a, n) {
  let base = dec(a), out = SCALE, e = n;
  while (e > 0) { if (e & 1) out = mul(out, base); base = mul(base, base); e >>= 1; }
  return out;
}
export const cmp = (a, b) => { const x = dec(a), y = dec(b); return x < y ? -1 : x > y ? 1 : 0; };
export const min = (...xs) => xs.map(dec).reduce((a, b) => (b < a ? b : a));
export const max = (...xs) => xs.map(dec).reduce((a, b) => (b > a ? b : a));
export const isZero = (a) => dec(a) === 0n;

/** Rounds half-up to `dp` places (still scaled). */
export function round(a, dp = 2) {
  const unit = pow10(DP - dp);
  return divRound(dec(a), unit) * unit;
}
/** Rounds down (toward zero) to a multiple of `step` (e.g. sizing rounded down to $1,000). */
export function floorTo(a, step) {
  const s = dec(step);
  return (dec(a) / s) * s;
}
/** Exact decimal string with `dp` places. */
export function toFixed(a, dp = 2) {
  const r = round(a, dp);
  const neg = r < 0n, x = abs(r);
  const int = x / SCALE, frac = (x % SCALE).toString().padStart(DP, '0').slice(0, dp);
  return `${neg ? '-' : ''}${int}${dp ? `.${frac}` : ''}`;
}
/** Rounded value as a JS number for JSON output (only after rounding). */
export const toNum = (a, dp = 2) => Number(toFixed(a, dp));
