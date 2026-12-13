import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { buildContainer, type AppContainer } from '../../src/container.js';
import { events, setupTestDb, type TestDbContext } from './helpers/testDb.js';

describe('Booking & cancellation concurrency (Postgres integration)', () => {
  let ctx: TestDbContext | undefined;
  let container: AppContainer | undefined;
  let buyerToken = '';
  let eventId = '';

  beforeAll(async () => {
    ctx = await setupTestDb();
    container = buildContainer(
      parseEnv({
        DATABASE_URL:
          process.env['TEST_DATABASE_URL'] ??
          'postgresql://stub:stub_dev_password@localhost:5432/stub_test',
        JWT_SECRET: 'slice-12-concurrency-jwt-secret-32-chars',
        LOG_LEVEL: 'silent',
      }),
    );
  });

  beforeEach(async () => {
    await ctx?.truncateAll();
    if (!ctx || !container) return;

    const reg = await request(container.app)
      .post('/api/auth/register')
      .send({ name: 'Race Buyer', email: 'race@example.test', password: 'StrongPassword1!' })
      .expect(201);
    buyerToken = (reg.body as { token: string }).token;

    const inserted = await ctx.db
      .insert(events)
      .values({
        code: 'RACE-10',
        name: 'Limited Warehouse Set',
        venue: 'Dockyard Stage',
        category: 'concert',
        startsAt: new Date('2027-11-01T19:00:00.000Z'),
        ticketPricePaise: 50000,
        seatsAvailable: 10,
      })
      .returning();
    eventId = inserted[0]?.id ?? '';
  });

  afterAll(async () => {
    await ctx?.close();
    await container?.shutdown();
  });

  it('sells exactly 10 seats across 20 concurrent bookings and restores seats once on double cancel', async () => {
    if (!container || !ctx) throw new Error('Test context not initialized');
    const app = container.app;

    const attempts = await Promise.all(
      Array.from({ length: 20 }, () =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .auth(buyerToken, { type: 'bearer' })
          .send({ tickets: 1 }),
      ),
    );

    const created = attempts.filter((r) => r.status === 201);
    const rejected = attempts.filter((r) => r.status === 409);
    expect(created).toHaveLength(10);
    expect(rejected).toHaveLength(10);

    const rowAfterBook = await ctx.pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(rowAfterBook.rows[0]?.seats_available).toBe(0);

    const firstBookingId = (created[0]?.body as { id: string }).id;
    const cancelRace = await Promise.all([
      request(app)
        .post(`/api/bookings/${firstBookingId}/cancel`)
        .auth(buyerToken, { type: 'bearer' }),
      request(app)
        .post(`/api/bookings/${firstBookingId}/cancel`)
        .auth(buyerToken, { type: 'bearer' }),
    ]);

    expect(cancelRace.map((r) => r.status).sort()).toEqual([200, 409]);

    const rowAfterCancel = await ctx.pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(rowAfterCancel.rows[0]?.seats_available).toBe(1);
  });
});
