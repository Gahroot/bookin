// Local stand-in for The Tribunal's inquiry endpoint, strict about INTERFACES section 2.
import http from 'node:http';
import crypto from 'node:crypto';

const TOUCH = ['at', 'campaign', 'content', 'landing_path', 'medium', 'referrer_host', 'source', 'term'];
export function contractErrors(b) {
  const e = [];
  const isStr = (v) => typeof v === 'string';
  if (!/^[0-9a-f-]{36}$/.test(b.submission_id || '')) e.push('submission_id');
  if (!['qualified_form', 'partial'].includes(b.stage)) e.push('stage');
  if (!b.first_name) e.push('first_name');
  if (!/^\S+@\S+$/.test(b.email || '')) e.push('email');
  for (const k of ['business_type', 'revenue', 'project_type', 'timeline', 'budget']) if (!isStr(b.answers?.[k])) e.push(`answers.${k}`);
  if (b.answers?.role !== undefined && !['owner', 'executive', 'manager', 'other'].includes(b.answers.role)) e.push('answers.role');
  if (/^Role:/m.test(b.answers?.project_details || '')) e.push('role folded into project_details');
  if (typeof b.consent?.sms !== 'boolean' || typeof b.consent?.call !== 'boolean' || !isStr(b.consent?.text_version) || Number.isNaN(Date.parse(b.consent?.collected_at))) e.push('consent');
  for (const k of ['first', 'last']) {
    const t = b.attribution?.[k];
    if (JSON.stringify(Object.keys(t || {}).sort()) !== JSON.stringify(TOUCH) || Object.values(t).some((v) => !isStr(v)) || Number.isNaN(Date.parse(t.at))) e.push(`attribution.${k}`);
  }
  if (!isStr(b.page) || typeof b.test !== 'boolean') e.push('page/test');
  const known = ['submission_id', 'stage', 'first_name', 'last_name', 'email', 'phone', 'company_name', 'answers', 'consent', 'attribution', 'page', 'test'];
  for (const k of Object.keys(b)) if (!known.includes(k)) e.push(`unknown ${k}`);
  return e;
}

export async function fakeTribunal({ key = 'pk_test', secret = 'inquiry-secret', port = 0 } = {}) {
  const state = { down: false, status: 0, requests: [], inquiries: new Map(), key, secret };
  const server = http.createServer(async (req, res) => {
    let raw = '';
    for await (const c of req) raw += c;
    const send = (s, b) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };
    if (req.url === '/state') return send(200, { requests: state.requests, inquiries: [...state.inquiries.values()] });
    if (req.url === '/down' || req.url === '/up') { state.down = req.url === '/down'; return send(200, { down: state.down }); }
    state.requests.push({ url: req.url, down: state.down });
    if (state.down) return send(503, {});
    if (state.status) return send(state.status, {});
    if (req.url !== `/api/v1/p/inquiries/${key}`) return send(404, {});
    const ts = String(req.headers['x-inquiry-timestamp'] || '');
    const want = crypto.createHmac('sha256', secret).update(`${ts}.${raw}`).digest('hex');
    if (Math.abs(Date.now() / 1000 - Number(ts)) > 300 || req.headers['x-inquiry-signature'] !== want) return send(401, {});
    const body = JSON.parse(raw);
    const errors = contractErrors(body);
    if (errors.length) return send(422, { errors });
    const seen = state.inquiries.get(body.submission_id);
    state.inquiries.set(body.submission_id, { ...body, deliveries: (seen?.deliveries || 0) + 1 });
    send(202, { inquiry_id: `inq_${body.submission_id}`, duplicate: Boolean(seen) });
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { ...state, state, base, env: { TRIBUNAL_BASE_URL: base, TRIBUNAL_INQUIRY_KEY: key, TRIBUNAL_INQUIRY_SECRET: secret }, close: () => new Promise((r) => server.close(r)) };
}
