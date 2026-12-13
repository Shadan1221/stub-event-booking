import { migrate } from 'drizzle-orm/node-postgres/migrator';
import path from 'node:path';
import type { Pool } from 'pg';
import { createDrizzleDb, type AppDatabase } from '../../../src/db/drizzle.js';
import { createDbPool } from '../../../src/db/pool.js';
import { bookings, events, users } from '../../../src/db/schema.js';

export interface TestDbContext {
  pool: Pool;
  db: AppDatabase;
  truncateAll(): Promise<void>;
  close(): Promise<void>;
}

export async function setupTestDb(): Promise<TestDbContext> {
  const testDbUrl =
    process.env['TEST_DATABASE_URL'] ??
    'postgresql://stub:stub_dev_password@localhost:5432/stub_test';
  const pool = createDbPool(testDbUrl);
  const db = createDrizzleDb(pool);

  await migrate(db, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../drizzle'),
  });

  return {
    pool,
    db,
    async truncateAll() {
      await db.execute('TRUNCATE TABLE bookings, events, users RESTART IDENTITY CASCADE');
    },
    async close() {
      await pool.end();
    },
  };
}

export { bookings, events, users };
