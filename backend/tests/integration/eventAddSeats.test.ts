import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { buildContainer, type AppContainer } from '../../src/container.js';
import { events, setupTestDb, type TestDbContext } from './helpers/testDb.js';

describe('POST /api/events/:id/add-seats (Postgres integration)', () => {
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
        JWT_SECRET: 'slice-9-integration-jwt-secret-32-chars',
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
      .send({ name: 'User', email: 'user@example.test', password: 'StrongPassword1!' })
      .expect(201);
    userToken = (userReg.body as { token: string }).token;

    const inserted = await ctx.db
      .insert(events)
      .values([
        {
          code: 'ADD-1',
          name: 'Refillable Show',
          venue: 'Main Arena',
          category: 'conference',
          startsAt: new Date('2027-07-01T18:00:00.000Z'),
          ticketPricePaise: 50000,
          seatsAvailable: 0,
        },
        {
          code: 'ADD-OLD',
          name: 'Past Show',
          venue: 'Back Room',
          category: 'theatre',
          startsAt: new Date('2020-01-01T18:00:00.000Z'),
          ticketPricePaise: 25000,
          seatsAvailable: 5,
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

  it('requires ADMIN role, rejects invalid seat counts and started events, and increments seats atomically', async () => {
    if (!container) throw new Error('Container not initialized');

    await request(container.app)
      .post(`/api/events/${openEventId}/add-seats`)
      .send({ seats: 10 })
      .expect(401);

    await request(container.app)
      .post(`/api/events/${openEventId}/add-seats`)
      .auth(userToken, { type: 'bearer' })
      .send({ seats: 10 })
      .expect(403);

    for (const badValue of [0, -1, 2.5, '2', null, undefined]) {
      const payload = badValue === undefined ? {} : { seats: badValue };
      await request(container.app)
        .post(`/api/events/${openEventId}/add-seats`)
        .auth(adminToken, { type: 'bearer' })
        .send(payload)
        .expect(400);
    }

    await request(container.app)
      .post(`/api/events/${startedEventId}/add-seats`)
      .auth(adminToken, { type: 'bearer' })
      .send({ seats: 10 })
      .expect(409);

    const added = await request(container.app)
      .post(`/api/events/${openEventId}/add-seats`)
      .auth(adminToken, { type: 'bearer' })
      .send({ seats: 50 })
      .expect(200);
    expect(added.body).toMatchObject({
      id: openEventId,
      seatsAvailable: 50,
      soldOut: false,
      bookable: true,
    });
  });
});
