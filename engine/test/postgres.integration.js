import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { MIGRATIONS, migrate, requireSchema } from '../src/db.js';
import { deliverDue, inquiryStatus, storeInquiry } from '../src/inquiries.js';
import { validateLead } from '../src/api.js';
import { buildReport } from '../src/jobs/report.js';
import { fakeTribunal } from './fake-tribunal.js';
import { createScheduler, withJobLock } from '../src/scheduler.js';

const port = Number(process.env.BOOKIN_TEST_PG_PORT);
if (!Number.isInteger(port) || port < 32768 || port > 65535) throw new Error('Use the ephemeral loopback port of the isolated test container');
const pool = new pg.Pool({ host: '127.0.0.1', port, user: 'postgres', database: 'bookin_fixture', max: 4, ssl: false });

test('Postgres: idempotent schema migration, exclusive replicas and unique live calendar days', { timeout: 10000 }, async () => {
  try {
    await assert.rejects(migrate(pool, { production: true, existingOnly: true }), { code: '42P01' });
    await migrate(pool, { production: true });
    await migrate(pool, { production: true, existingOnly: true });
    await requireSchema(pool);
    await pool.query("INSERT INTO articles (slug,title,status) VALUES ('fixture','fixture','vetted')");
    await pool.query("INSERT INTO publication_days (day,slug,live_at,live_day) VALUES ('2026-12-17','fixture',now(),'2026-12-17')");
    await assert.rejects(pool.query("INSERT INTO publication_days (day,live_at,live_day) VALUES ('2026-12-18',now(),'2026-12-17')"), { code: '23505' });
    let release, entered;
    const latch = new Promise((resolve) => { release = resolve; });
    const started = new Promise((resolve) => { entered = resolve; });
    let calls = 0;
    const options = {
      db: pool, jobs: { draft: { schedule: { hour: 4 }, currentDay: true, run: async () => { calls++; entered(); await latch; } } },
      lock: withJobLock, now: () => new Date('2026-12-17T09:00Z'), log: { log() {}, error() {} },
    };
    const first = createScheduler(options).tick();
    await started;
    try { assert.deepEqual(await createScheduler(options).tick(), []); } finally { release(); }
    assert.deepEqual(await first, ['draft']);
    assert.deepEqual(await createScheduler(options).tick(), []);
    assert.equal(calls, 1);
  } finally { await pool.end(); }
});

test('Postgres: upgrade keeps existing leads, then intake survives an outage and parallel workers', { timeout: 20000 }, async () => {
  const admin = new pg.Client({ host: '127.0.0.1', port, user: 'postgres', database: 'postgres' });
  await admin.connect();
  await admin.query('DROP DATABASE IF EXISTS bookin_upgrade');
  await admin.query('CREATE DATABASE bookin_upgrade');
  await admin.end();
  const db = new pg.Pool({ host: '127.0.0.1', port, user: 'postgres', database: 'bookin_upgrade', max: 6 });
  const crm = await fakeTribunal();
  const quiet = { log() {}, error() {} };
  try {
    // The live database before this release: baseline 1-21 and one lead.
    await db.query(MIGRATIONS[0]);
    for (let i = 1; i < 22; i++) { await db.query(MIGRATIONS[i]); await db.query('INSERT INTO schema_migrations (version) VALUES ($1)', [i]); }
    await db.query("INSERT INTO leads (email, first_name) VALUES ('old@example.com', 'Old')");
    await assert.rejects(requireSchema(db));
    await migrate(db, { production: true, existingOnly: true });
    await migrate(db, { production: true, existingOnly: true });
    await requireSchema(db);
    assert.equal((await db.query("SELECT first_name FROM leads WHERE email = 'old@example.com'")).rows[0].first_name, 'Old');

    const v = validateLead({ submissionId: '3f8a4c1e-5b7d-4f2a-9c3e-1a2b3c4d5e6f', firstName: 'Ann', email: 'ann@example.com', budget: '25k+', role: 'owner', revenue: '5m-20m', projectType: 'automation', projectDetails: 'Orders are retyped by hand', page: '/book' }).value;
    const stored = await Promise.all(Array.from({ length: 6 }, () => storeInquiry(db, v)));
    assert.equal(stored.filter((r) => !r.duplicate).length, 1, 'parallel submits make one inquiry');
    crm.state.down = true;
    await deliverDue({ db, env: crm.env, log: quiet });
    assert.equal((await inquiryStatus(db, crm.env)).state, 'failing');
    crm.state.down = false;
    await db.query("UPDATE inquiries SET next_attempt_at = now() - interval '1 minute'");
    await Promise.all([1, 2, 3].map(() => deliverDue({ db, env: crm.env, log: quiet })));
    assert.equal(crm.inquiries.get(v.submissionId).deliveries, 1, 'parallel workers deliver once');
    assert.equal((await inquiryStatus(db, crm.env)).state, 'ok');
    assert.match(await buildReport(db, crm.env), /Inquiries reaching the CRM:\*\* yes/);
  } finally { await crm.close(); await db.end(); }
});
