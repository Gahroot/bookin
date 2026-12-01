// Display formatting for already-rounded engine outputs (strings only; no math happens here).
const group = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const usd = (n) => (n == null ? 'n/a' : `${n < 0 ? '-' : ''}$${group(Math.round(Math.abs(n)).toString())}`);
export const usdM = (n) => (n == null ? 'n/a' : `$${(n / 1e6).toFixed(n % 1e6 === 0 ? 0 : n % 1e5 === 0 ? 1 : 2)}M`);
export const pct = (x, dp = 1) => (x == null ? 'n/a' : `${(x * 100).toFixed(dp)}%`);
export const mult = (x) => (x == null ? 'n/a' : `${x.toFixed(2)}x`);
export const bps = (n) => `${n > 0 ? '+' : ''}${n} bps`;
export const int = (n) => (n == null ? 'n/a' : group(String(Math.round(n))));
