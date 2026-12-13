import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { buildContainer, type AppContainer } from '../../src/container.js';
import { events, setupTestDb, type TestDbContext } from './helpers/testDb.js';

describe('POST /api/bookings/:id/cancel (Postgres integration)', () => {
  let ctx: TestDbContext | undefined;
  let container: AppContainer | undefined;
  let adminToken = '';
  let buyerToken = '';
  let otherToken = '';
  let eventId = '';
  let bookingId = '';

  beforeAll(async () => {
    ctx = await setupTestDb();
    container = buildContainer(
      parseEnv({
        DATABASE_URL:
          process.env['TEST_DATABASE_URL'] ??
          'postgresql://stub:stub_dev_password@localhost:5432/stub_test',
        JWT_SECRET: 'slice-11-integration-jwt-secret-32-chars',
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

    const buyerReg = await api
      .post('/api/auth/register')
      .send({ name: 'Buyer', email: 'buyer@example.test', password: 'StrongPassword1!' })
      .expect(201);
    buyerToken = (buyerReg.body as { token: string }).token;

    const otherReg = await api
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'other@example.test', password: 'StrongPassword1!' })
      .expect(201);
    otherToken = (otherReg.body as { token: string }).token;

    const inserted = await ctx.db
      .insert(events)
      .values({
        code: 'CAN-101',
        name: 'Cancel Test Gig',
        venue: 'Studio Hall',
        category: 'concert',
        startsAt: new Date('2027-10-01T18:00:00.000Z'),
        ticketPricePaise: 50000,
        seatsAvailable: 10,
      })
      .returning();
    eventId = inserted[0]?.id ?? '';

    const booked = await api
      .post(`/api/events/${eventId}/book`)
      .auth(buyerToken, { type: 'bearer' })
      .send({ tickets: 4 })
      .expect(201);
    bookingId = (booked.body as { id: string }).id;
  });

  afterAll(async () => {
    await ctx?.close();
    await container?.shutdown();
  });

  it('rejects non-owners (including admins) with 403, restores seats on owner cancel, and rejects double cancel', async () => {
    if (!container || !ctx) throw new Error('Test context not initialized');

    await request(container.app).post(`/api/bookings/${bookingId}/cancel`).expect(401);

    await request(container.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .auth(otherToken, { type: 'bearer' })
      .expect(403);

    await request(container.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .auth(adminToken, { type: 'bearer' })
      .expect(403);

    const cancelled = await request(container.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .auth(buyerToken, { type: 'bearer' })
      .expect(200);
    expect(cancelled.body).toMatchObject({
      id: bookingId,
      status: 'cancelled',
      cancellable: false,
      event: { seatsAvailable: 10 },
    });

    await request(container.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .auth(buyerToken, { type: 'bearer' })
      .expect(409);

    // Once cancelled, admin can now soft-delete the unbooked event.
    await request(container.app)
      .delete(`/api/events/${eventId}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(204);
  });

  it('rejects cancellation once the event has started', async () => {
    if (!container || !ctx) throw new Error('Test context not initialized');

    await ctx.pool.query(
      "UPDATE events SET starts_at = now() - interval '1 minute' WHERE id = $1",
      [eventId],
    );

    const res = await request(container.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .auth(buyerToken, { type: 'bearer' })
      .expect(409);
    expect((res.body as { error: { code: string } }).error.code).toBe('EVENT_ALREADY_STARTED');
  });
});
