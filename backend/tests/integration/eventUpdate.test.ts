import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { buildContainer, type AppContainer } from '../../src/container.js';
import { events, setupTestDb, type TestDbContext } from './helpers/testDb.js';

describe('PUT /api/events/:id (Postgres integration)', () => {
  let ctx: TestDbContext | undefined;
  let container: AppContainer | undefined;
  let adminToken = '';
  let userToken = '';
  let event1Id = '';
  let event2Id = '';
  let startedId = '';

  beforeAll(async () => {
    ctx = await setupTestDb();
    container = buildContainer(
      parseEnv({
        DATABASE_URL:
          process.env['TEST_DATABASE_URL'] ??
          'postgresql://stub:stub_dev_password@localhost:5432/stub_test',
        JWT_SECRET: 'slice-6-integration-jwt-secret-32-chars',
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
          code: 'EVT-1',
          name: 'First Event',
          venue: 'Venue A',
          category: 'concert',
          startsAt: new Date('2027-04-01T18:00:00.000Z'),
          ticketPricePaise: 50000,
          seatsAvailable: 25,
        },
        {
          code: 'EVT-2',
          name: 'Second Event',
          venue: 'Venue B',
          category: 'theatre',
          startsAt: new Date('2027-05-01T18:00:00.000Z'),
          ticketPricePaise: 75000,
          seatsAvailable: 40,
        },
        {
          code: 'OLD-1',
          name: 'Already Started',
          venue: 'Venue C',
          category: 'sports',
          startsAt: new Date('2020-01-01T18:00:00.000Z'),
          ticketPricePaise: 30000,
          seatsAvailable: 10,
        },
      ])
      .returning();
    event1Id = inserted[0]?.id ?? '';
    event2Id = inserted[1]?.id ?? '';
    startedId = inserted[2]?.id ?? '';
  });

  afterAll(async () => {
    await ctx?.close();
    await container?.shutdown();
  });

  it('requires ADMIN role and rejects seatsAvailable, past dates, started events, and code conflicts', async () => {
    if (!container) throw new Error('Container not initialized');

    await request(container.app)
      .put(`/api/events/${event1Id}`)
      .auth(userToken, { type: 'bearer' })
      .send({ name: 'No access' })
      .expect(403);

    await request(container.app)
      .put(`/api/events/${event1Id}`)
      .auth(adminToken, { type: 'bearer' })
      .send({ seatsAvailable: 99 })
      .expect(400);

    await request(container.app)
      .put(`/api/events/${event1Id}`)
      .auth(adminToken, { type: 'bearer' })
      .send({ startsAt: '2020-01-01T00:00:00.000Z' })
      .expect(400);

    await request(container.app)
      .put(`/api/events/${event1Id}`)
      .auth(adminToken, { type: 'bearer' })
      .send({ code: 'evt-2' })
      .expect(409);

    await request(container.app)
      .put(`/api/events/${startedId}`)
      .auth(adminToken, { type: 'bearer' })
      .send({ name: 'Too late' })
      .expect(409);

    const sameCodeRes = await request(container.app)
      .put(`/api/events/${event1Id}`)
      .auth(adminToken, { type: 'bearer' })
      .send({ code: ' evt-1 ', ticketPricePaise: 62000, venue: 'Updated Hall' });
    expect(sameCodeRes.status).toBe(200);
    expect(sameCodeRes.body).toMatchObject({
      id: event1Id,
      code: 'EVT-1',
      ticketPricePaise: 62000,
      venue: 'Updated Hall',
      seatsAvailable: 25,
    });
    expect(event2Id).toBeTruthy();
  });
});
