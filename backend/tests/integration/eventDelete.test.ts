import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { buildContainer, type AppContainer } from '../../src/container.js';
import { events, setupTestDb, type TestDbContext } from './helpers/testDb.js';

describe('DELETE /api/events/:id (Postgres integration)', () => {
  let ctx: TestDbContext | undefined;
  let container: AppContainer | undefined;
  let adminToken = '';
  let userToken = '';
  let eventId = '';

  beforeAll(async () => {
    ctx = await setupTestDb();
    container = buildContainer(
      parseEnv({
        DATABASE_URL:
          process.env['TEST_DATABASE_URL'] ??
          'postgresql://stub:stub_dev_password@localhost:5432/stub_test',
        JWT_SECRET: 'slice-7-integration-jwt-secret-32-chars',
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
      .values({
        code: 'DEL-101',
        name: 'Removable Gig',
        venue: 'Studio Basement',
        category: 'concert',
        startsAt: new Date('2027-06-01T18:00:00.000Z'),
        ticketPricePaise: 45000,
        seatsAvailable: 60,
      })
      .returning();
    eventId = inserted[0]?.id ?? '';
  });

  afterAll(async () => {
    await ctx?.close();
    await container?.shutdown();
  });

  it('requires ADMIN role, soft-deletes unbooked event, hides it from queries, and preserves unique code', async () => {
    if (!container) throw new Error('Container not initialized');

    await request(container.app).delete(`/api/events/${eventId}`).expect(401);

    await request(container.app)
      .delete(`/api/events/${eventId}`)
      .auth(userToken, { type: 'bearer' })
      .expect(403);

    await request(container.app)
      .delete(`/api/events/${eventId}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(204);

    // Repeating delete or updating a soft-deleted event yields 404.
    await request(container.app)
      .delete(`/api/events/${eventId}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(404);

    await request(container.app)
      .put(`/api/events/${eventId}`)
      .auth(adminToken, { type: 'bearer' })
      .send({ name: 'Should fail' })
      .expect(404);

    const listRes = await request(container.app)
      .get('/api/events')
      .auth(userToken, { type: 'bearer' })
      .expect(200);
    expect((listRes.body as { items: unknown[] }).items).toHaveLength(0);

    // Code stays reserved for lifetime auditability even after soft delete.
    const dupCodeRes = await request(container.app)
      .post('/api/events')
      .auth(adminToken, { type: 'bearer' })
      .send({
        code: 'del-101',
        name: 'Reused Code Gig',
        venue: 'Hall C',
        category: 'concert',
        startsAt: '2027-07-01T18:00:00.000Z',
        ticketPricePaise: 60000,
        seatsAvailable: 20,
      })
      .expect(409);
    expect((dupCodeRes.body as { error: { code: string } }).error.code).toBe('EVENT_CODE_TAKEN');
  });
});
