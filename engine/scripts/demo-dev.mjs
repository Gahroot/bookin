// Local dev server for the live demos only (no Postgres, no scheduler). Uses your local Codex login
// ($CODEX_HOME or ~/.codex). Run: node engine/scripts/demo-dev.mjs  then  ENGINE_URL=http://localhost:8899 npm run dev
import http from 'node:http';
import { createHandler } from '../src/api.js';

const port = Number(process.env.DEMO_PORT) || 8899;
const server = http.createServer(createHandler({ db: { query: async () => ({ rows: [] }) }, codexStatus: async () => ({}) }));
server.listen(port, () => console.log(`demo engine on http://localhost:${port}`));
