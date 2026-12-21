import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { migrate, requireSchema } from '../src/db.js';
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
