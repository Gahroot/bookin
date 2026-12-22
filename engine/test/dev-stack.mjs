// Whole intake locally, no real services: in-memory database, the real engine API and a fake Tribunal.
//   node engine/test/dev-stack.mjs
//   ENGINE_URL=http://127.0.0.1:8791 SITE_INGEST_SECRET=dev-secret npm run dev
// Fake Tribunal on :8792: GET /state shows what arrived, GET /down and /up simulate an outage.
import http from 'node:http';
import { createHandler } from '../src/api.js';
import { createDeliverer } from '../src/inquiries.js';
import { memDb } from './helpers.js';
import { fakeTribunal } from './fake-tribunal.js';

const crm = await fakeTribunal({ port: 8792 });
const db = await memDb();
const env = { ...crm.env };
const deliverer = createDeliverer({ db, env });
http.createServer(createHandler({ db, env, deliverer, adminToken: 'dev-admin', siteSecret: 'dev-secret', codexStatus: async () => ({ loggedIn: false }) }))
  .listen(8791, '127.0.0.1', () => { deliverer.start(2000); console.log('ready: engine :8791, fake Tribunal :8792'); });
