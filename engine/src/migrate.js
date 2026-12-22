import { createPool, migrate } from './db.js';

const db = createPool();
try {
  await migrate(db, { production: true, existingOnly: true });
  console.log('Engine schema migration ledger is current.');
} finally {
  await db.end();
}
