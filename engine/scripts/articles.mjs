// Approve website articles from the command line.
//   ENGINE_URL=... ADMIN_TOKEN=... node engine/scripts/articles.mjs            list what is waiting
//   ... node engine/scripts/articles.mjs show <slug>                           read it
//   ... node engine/scripts/articles.mjs approve <slug>  (or: reject <slug>)   decide
const [cmd = 'list', slug = ''] = process.argv.slice(2);
const base = String(process.env.ENGINE_URL || '').replace(/\/+$/, '');
const token = process.env.ADMIN_TOKEN;
if (!base || !token) { console.error('Set ENGINE_URL and ADMIN_TOKEN.'); process.exit(2); }
if (!['list', 'show', 'approve', 'reject'].includes(cmd) || (cmd !== 'list' && !/^[a-z0-9-]+$/.test(slug))) { console.error('Use: list | show <slug> | approve <slug> | reject <slug>'); process.exit(2); }
const path = cmd === 'list' ? '' : cmd === 'show' ? `/${slug}` : `/${slug}/${cmd}`;
const res = await fetch(`${base}/api/admin/articles${path}`, { method: ['approve', 'reject'].includes(cmd) ? 'POST' : 'GET', headers: { authorization: `Bearer ${token}` } });
const body = await res.json().catch(() => ({}));
if (!res.ok) { console.error(`Failed (${res.status}): ${body.error || 'unknown error'}`); process.exit(1); }
if (cmd === 'list') { if (!body.articles.length) console.log('Nothing waiting.'); for (const a of body.articles) console.log(`${a.state.padEnd(22)} ${a.slug}  "${a.title}"`); }
else if (cmd === 'show') console.log(body.text);
else console.log(cmd === 'approve' ? 'Approved. It publishes in the next daily slot after its checks pass.' : 'Declined. It will not be published.');
