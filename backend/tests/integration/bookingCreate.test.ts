import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { buildContainer, type AppContainer } from '../../src/container.js';
import { events, setupTestDb, type TestDbContext } from './helpers/testDb.js';

describe('POST /api/events/:id/book (Postgres integration)', () => {
  let ctx: TestDbContext | undefined;
  let container: AppContainer | undefined;
  let adminToken = '';
  let userToken = '';
  let openEventId = '';
  let startedEventId = '';

  beforeAll(async () => {
    ctx = await setupTestDb();
    container = buildContainer(
      parseEnv({
        DATABASE_URL:
          process.env['TEST_DATABASE_URL'] ??
          'postgresql://stub:stub_dev_password@localhost:5432/stub_test',
        JWT_SECRET: 'slice-8-integration-jwt-secret-32-chars',
        LOG_LEVEL: 'silent',
      }),
    );
  });

  beforeEach(async () => {
    await ctx?.truncateAll();
    if (!ctx || !container) return;

    const api = request(container.app);
    const adminReg = await api
      .post('/api/auth/register')
      .send({ name: 'Admin', email: 'admin@example.test', password: 'StrongPassword1!' })
      .expect(201);
    adminToken = (adminReg.body as { token: string }).token;
    await ctx.pool.query('UPDATE users SET role = $1 WHERE email = $2', [
      'ADMIN',
      'admin@example.test',
    ]);

    const userReg = await api
      .post('/api/auth/register')
      .send({ name: 'Buyer', email: 'buyer@example.test', password: 'StrongPassword1!' })
      .expect(201);
    userToken = (userReg.body as { token: string }).token;

    const inserted = await ctx.db
      .insert(events)
      .values([
        {
          code: 'BK-OPEN',
          name: 'Open Concert',
          venue: 'Main Room',
          category: 'concert',
          startsAt: new Date('2027-06-01T18:00:00.000Z'),
          ticketPricePaise: 52550,
          seatsAvailable: 5,
        },
        {
          code: 'BK-PAST',
          name: 'Past Show',
          venue: 'Back Room',
          category: 'theatre',
          startsAt: new Date('2020-01-01T18:00:00.000Z'),
          ticketPricePaise: 30000,
          seatsAvailable: 10,
        },
      ])
      .returning();
    openEventId = inserted[0]?.id ?? '';
    startedEventId = inserted[1]?.id ?? '';
  });

  afterAll(async () => {
    await ctx?.close();
    await container?.shutdown();
  });

  it('rejects unauthenticated, invalid ticket values, started events, and over-capacity without altering seats', async () => {
    if (!container || !ctx) throw new Error('Test context not initialized');

    await request(container.app)
      .post(`/api/events/${openEventId}/book`)
      .send({ tickets: 1 })
      .expect(401);

    for (const badValue of [0, -1, 2.5, '2', null, undefined]) {
      const payload = badValue === undefined ? {} : { tickets: badValue };
      await request(container.app)
        .post(`/api/events/${openEventId}/book`)
        .auth(userToken, { type: 'bearer' })
        .send(payload)
        .expect(400);
    }

    const pastRes = await request(container.app)
      .post(`/api/events/${startedEventId}/book`)
      .auth(userToken, { type: 'bearer' })
      .send({ tickets: 1 })
      .expect(409);
    expect((pastRes.body as { error: { code: string } }).error.code).toBe('EVENT_ALREADY_STARTED');

    const overRes = await request(container.app)
      .post(`/api/events/${openEventId}/book`)
      .auth(userToken, { type: 'bearer' })
      .send({ tickets: 6 })
      .expect(409);
    expect((overRes.body as { error: { code: string } }).error.code).toBe('INSUFFICIENT_SEATS');

    const checkSeats = await ctx.pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [openEventId],
    );
    expect(checkSeats.rows[0]?.seats_available).toBe(5);
  });

  it('books seats atomically, snapshots unit price across later edits, and blocks admin delete while confirmed', async () => {
    if (!container || !ctx) throw new Error('Test context not initialized');

    const firstBooking = await request(container.app)
      .post(`/api/events/${openEventId}/book`)
      .auth(userToken, { type: 'bearer' })
      .send({ tickets: 2 })
      .expect(201);

    expect(firstBooking.body).toMatchObject({
      eventId: openEventId,
      tickets: 2,
      unitPricePaise: 52550,
      totalPricePaise: 105100,
      status: 'confirmed',
      cancellable: true,
    });

    // Updating ticket price later must never mutate existing booking snapshot.
    await request(container.app)
      .put(`/api/events/${openEventId}`)
      .auth(adminToken, { type: 'bearer' })
      .send({ ticketPricePaise: 99900 })
      .expect(200);

    const savedRows = await ctx.pool.query<{
      unit_price_paise: number;
      total_price_paise: number;
    }>('SELECT unit_price_paise, total_price_paise FROM bookings WHERE id = $1', [
      (firstBooking.body as { id: string }).id,
    ]);
    expect(savedRows.rows[0]).toEqual({ unit_price_paise: 52550, total_price_paise: 105100 });

    // Admin delete is blocked while confirmed bookings exist.
    const deleteBlocked = await request(container.app)
      .delete(`/api/events/${openEventId}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(409);
    expect((deleteBlocked.body as { error: { code: string } }).error.code).toBe(
      'EVENT_HAS_BOOKINGS',
    );

    // Exhausting remaining 3 seats leaves 0 seats and rejects subsequent 1-ticket attempt.
    await request(container.app)
      .post(`/api/events/${openEventId}/book`)
      .auth(userToken, { type: 'bearer' })
      .send({ tickets: 3 })
      .expect(201);

    await request(container.app)
      .post(`/api/events/${openEventId}/book`)
      .auth(userToken, { type: 'bearer' })
      .send({ tickets: 1 })
      .expect(409);
  });
});
