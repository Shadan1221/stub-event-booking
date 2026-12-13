import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { buildContainer, type AppContainer } from '../../src/container.js';
import { events, setupTestDb, type TestDbContext } from './helpers/testDb.js';

describe('GET /api/events (Postgres integration)', () => {
  let ctx: TestDbContext | undefined;
  let container: AppContainer | undefined;
  let userToken = '';

  beforeAll(async () => {
    ctx = await setupTestDb();
    container = buildContainer(
      parseEnv({
        DATABASE_URL:
          process.env['TEST_DATABASE_URL'] ??
          'postgresql://stub:stub_dev_password@localhost:5432/stub_test',
        JWT_SECRET: 'slice-4-integration-jwt-secret-32-chars',
        LOG_LEVEL: 'silent',
      }),
    );
  });

  beforeEach(async () => {
    await ctx?.truncateAll();
    if (!ctx || !container) return;

    const reg = await request(container.app)
      .post('/api/auth/register')
      .send({ name: 'Viewer', email: 'viewer@example.test', password: 'StrongPassword1!' })
      .expect(201);
    userToken = (reg.body as { token: string }).token;

    const now = Date.now();
    await ctx.db.insert(events).values([
      {
        code: 'PAST-01',
        name: 'Already Happened',
        venue: 'Old Venue',
        category: 'concert',
        startsAt: new Date(now - 3600_000),
        ticketPricePaise: 50000,
        seatsAvailable: 10,
      },
      {
        code: 'DEL-01',
        name: 'Soft Deleted',
        venue: 'Ghost Hall',
        category: 'theatre',
        startsAt: new Date(now + 86400_000),
        ticketPricePaise: 50000,
        seatsAvailable: 10,
        deletedAt: new Date(now),
      },
      {
        code: 'NEXT-02',
        name: 'Second Show',
        venue: 'Hall B',
        category: 'conference',
        startsAt: new Date(now + 2 * 86400_000),
        ticketPricePaise: 90000,
        seatsAvailable: 20,
      },
      {
        code: 'NEXT-01',
        name: 'First Show',
        venue: 'Hall A',
        category: 'sports',
        startsAt: new Date(now + 86400_000),
        ticketPricePaise: 40000,
        seatsAvailable: 5,
      },
    ]);
  });

  afterAll(async () => {
    await ctx?.close();
    await container?.shutdown();
  });

  it('requires authentication on GET /api/events', async () => {
    if (!container) throw new Error('Container not initialized');
    await request(container.app).get('/api/events').expect(401);
  });

  it('returns only upcoming non-deleted events with pagination and sorting', async () => {
    if (!container) throw new Error('Container not initialized');

    const res = await request(container.app)
      .get('/api/events')
      .auth(userToken, { type: 'bearer' })
      .query({ page: '1', limit: '1', sort: 'startsAt:asc' });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      total: 2,
      page: 1,
      limit: 1,
      items: [{ code: 'NEXT-01', bookable: true }],
    });

    const page2 = await request(container.app)
      .get('/api/events')
      .auth(userToken, { type: 'bearer' })
      .query({ page: '2', limit: '1', sort: 'startsAt:asc' });

    expect(page2.status).toBe(200);
    expect(page2.body).toMatchObject({
      total: 2,
      page: 2,
      limit: 1,
      items: [{ code: 'NEXT-02' }],
    });
  });
});
