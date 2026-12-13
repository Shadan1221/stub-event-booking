import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { buildContainer, type AppContainer } from '../../src/container.js';
import { setupTestDb, type TestDbContext } from './helpers/testDb.js';

const futureIso = '2027-03-20T18:00:00.000Z';

describe('POST /api/events (Postgres integration)', () => {
  let ctx: TestDbContext | undefined;
  let container: AppContainer | undefined;
  let adminToken = '';
  let userToken = '';

  const validEvent = {
    code: '  ab-1  ',
    name: 'Bangalore Synth Night',
    venue: 'Foxtrot Stage',
    category: 'concert',
    startsAt: futureIso,
    ticketPricePaise: 99900,
    seatsAvailable: 40,
  };

  beforeAll(async () => {
    ctx = await setupTestDb();
    container = buildContainer(
      parseEnv({
        DATABASE_URL:
          process.env['TEST_DATABASE_URL'] ??
          'postgresql://stub:stub_dev_password@localhost:5432/stub_test',
        JWT_SECRET: 'slice-3-integration-jwt-secret-32-chars',
        LOG_LEVEL: 'silent',
      }),
    );
  });

  beforeEach(async () => {
    await ctx?.truncateAll();
    if (!ctx || !container) return;

    const api = request(container.app);
    const adminRes = await api
      .post('/api/auth/register')
      .send({ name: 'Admin Op', email: 'admin@example.test', password: 'StrongPassword1!' })
      .expect(201);
    adminToken = (adminRes.body as { token: string }).token;
    await ctx.pool.query('UPDATE users SET role = $1 WHERE email = $2', [
      'ADMIN',
      'admin@example.test',
    ]);

    const userRes = await api
      .post('/api/auth/register')
      .send({ name: 'Attendee', email: 'user@example.test', password: 'StrongPassword1!' })
      .expect(201);
    userToken = (userRes.body as { token: string }).token;
  });

  afterAll(async () => {
    await ctx?.close();
    await container?.shutdown();
  });

  it('rejects unauthenticated requests with 401 and non-admin users with 403', async () => {
    if (!container) throw new Error('Container not initialized');

    await request(container.app).post('/api/events').send(validEvent).expect(401);

    const forbiddenRes = await request(container.app)
      .post('/api/events')
      .auth(userToken, { type: 'bearer' })
      .send(validEvent);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
  });

  it('creates an event as admin with normalized code and rejects case-variant duplicates with 409', async () => {
    if (!container) throw new Error('Container not initialized');

    const createdRes = await request(container.app)
      .post('/api/events')
      .auth(adminToken, { type: 'bearer' })
      .send(validEvent);

    expect(createdRes.status).toBe(201);
    expect(createdRes.body).toEqual({
      id: expect.any(String) as string,
      code: 'AB-1',
      name: 'Bangalore Synth Night',
      venue: 'Foxtrot Stage',
      category: 'concert',
      startsAt: futureIso,
      ticketPricePaise: 99900,
      seatsAvailable: 40,
      started: false,
      soldOut: false,
      bookable: true,
      bookableReason: null,
    });

    const dupRes = await request(container.app)
      .post('/api/events')
      .auth(adminToken, { type: 'bearer' })
      .send({ ...validEvent, code: 'AB-1' });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body).toMatchObject({ error: { code: 'EVENT_CODE_TAKEN' } });
  });

  it('returns 400 VALIDATION_ERROR for past date or non-integer seats/price', async () => {
    if (!container) throw new Error('Container not initialized');

    const pastRes = await request(container.app)
      .post('/api/events')
      .auth(adminToken, { type: 'bearer' })
      .send({ ...validEvent, startsAt: '2020-01-01T00:00:00.000Z' });
    expect(pastRes.status).toBe(400);
    expect(pastRes.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const floatSeatsRes = await request(container.app)
      .post('/api/events')
      .auth(adminToken, { type: 'bearer' })
      .send({ ...validEvent, seatsAvailable: 2.5 });
    expect(floatSeatsRes.status).toBe(400);
    expect(floatSeatsRes.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });
});
