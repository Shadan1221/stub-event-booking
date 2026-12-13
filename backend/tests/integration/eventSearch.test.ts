import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { buildContainer, type AppContainer } from '../../src/container.js';
import { events, setupTestDb, type TestDbContext } from './helpers/testDb.js';

describe('GET /api/events/search (Postgres integration)', () => {
  let ctx: TestDbContext | undefined;
  let container: AppContainer | undefined;
  let userToken = '';
  let adminToken = '';

  const future1 = '2027-02-10T18:00:00.000Z';
  const future2 = '2027-03-10T18:00:00.000Z';

  beforeAll(async () => {
    ctx = await setupTestDb();
    container = buildContainer(
      parseEnv({
        DATABASE_URL:
          process.env['TEST_DATABASE_URL'] ??
          'postgresql://stub:stub_dev_password@localhost:5432/stub_test',
        JWT_SECRET: 'slice-5-integration-jwt-secret-32-chars',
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

    await ctx.db.insert(events).values([
      {
        code: 'CON-10',
        name: 'Night Train Live',
        venue: 'The Yard',
        category: 'concert',
        startsAt: new Date(future1),
        ticketPricePaise: 52550,
        seatsAvailable: 10,
      },
      {
        code: 'SPO-20',
        name: 'City Derby Match',
        venue: 'National Stadium',
        category: 'sports',
        startsAt: new Date(future2),
        ticketPricePaise: 120000,
        seatsAvailable: 100,
      },
      {
        code: 'OLD-01',
        name: 'Past Acoustic Night',
        venue: 'The Yard',
        category: 'concert',
        startsAt: new Date('2020-01-01T18:00:00.000Z'),
        ticketPricePaise: 40000,
        seatsAvailable: 0,
      },
    ]);
  });

  afterAll(async () => {
    await ctx?.close();
    await container?.shutdown();
  });

  it('filters by name, venue, category, date range, and price range', async () => {
    if (!container) throw new Error('Container not initialized');

    const res = await request(container.app)
      .get('/api/events/search')
      .auth(userToken, { type: 'bearer' })
      .query({
        name: 'night',
        venue: 'yard',
        category: 'concert',
        from: future1,
        to: future1,
        minPrice: '52550',
        maxPrice: '52550',
      });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      total: 1,
      items: [{ code: 'CON-10', bookable: true }],
    });

    const empty = await request(container.app)
      .get('/api/events/search')
      .auth(userToken, { type: 'bearer' })
      .query({ name: 'nonexistent' });
    expect(empty.status).toBe(200);
    expect(empty.body).toMatchObject({ items: [], total: 0 });
  });

  it('enforces admin-only includePast and rejects invalid ranges with 400', async () => {
    if (!container) throw new Error('Container not initialized');

    await request(container.app)
      .get('/api/events/search')
      .auth(userToken, { type: 'bearer' })
      .query({ includePast: 'true' })
      .expect(403);

    const adminPast = await request(container.app)
      .get('/api/events/search')
      .auth(adminToken, { type: 'bearer' })
      .query({ includePast: 'true', venue: 'yard' });
    expect(adminPast.status).toBe(200);
    expect(adminPast.body).toMatchObject({ total: 2 });

    await request(container.app)
      .get('/api/events/search')
      .auth(userToken, { type: 'bearer' })
      .query({ minPrice: '200', maxPrice: '100' })
      .expect(400);

    await request(container.app)
      .get('/api/events/search')
      .auth(userToken, { type: 'bearer' })
      .query({ from: future2, to: future1 })
      .expect(400);
  });
});
