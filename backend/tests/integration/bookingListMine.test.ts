import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { buildContainer, type AppContainer } from '../../src/container.js';
import { bookings, events, setupTestDb, type TestDbContext } from './helpers/testDb.js';

describe('GET /api/bookings/me (Postgres integration)', () => {
  let ctx: TestDbContext | undefined;
  let container: AppContainer | undefined;
  let aliceToken = '';
  let bobToken = '';
  let aliceId = '';
  let bobId = '';
  let activeEventId = '';
  let deletedCancelledEventId = '';

  beforeAll(async () => {
    ctx = await setupTestDb();
    container = buildContainer(
      parseEnv({
        DATABASE_URL:
          process.env['TEST_DATABASE_URL'] ??
          'postgresql://stub:stub_dev_password@localhost:5432/stub_test',
        JWT_SECRET: 'slice-10-integration-jwt-secret-32-chars',
        LOG_LEVEL: 'silent',
      }),
    );
  });

  beforeEach(async () => {
    await ctx?.truncateAll();
    if (!ctx || !container) return;

    const api = request(container.app);
    const aliceReg = await api
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@example.test', password: 'StrongPassword1!' })
      .expect(201);
    aliceToken = (aliceReg.body as { token: string }).token;
    aliceId = (aliceReg.body as { user: { id: string } }).user.id;

    const bobReg = await api
      .post('/api/auth/register')
      .send({ name: 'Bob', email: 'bob@example.test', password: 'StrongPassword1!' })
      .expect(201);
    bobToken = (bobReg.body as { token: string }).token;
    bobId = (bobReg.body as { user: { id: string } }).user.id;

    const insertedEvents = await ctx.db
      .insert(events)
      .values([
        {
          code: 'ME-UP',
          name: 'Upcoming Fest',
          venue: 'Park Lawn',
          category: 'concert',
          startsAt: new Date('2027-08-01T18:00:00.000Z'),
          ticketPricePaise: 60000,
          seatsAvailable: 40,
        },
        {
          code: 'ME-DEL',
          name: 'Deleted Historical Event',
          venue: 'Old Hall',
          category: 'theatre',
          startsAt: new Date('2027-09-01T18:00:00.000Z'),
          ticketPricePaise: 35000,
          seatsAvailable: 20,
          deletedAt: new Date('2026-12-01T10:00:00.000Z'),
        },
      ])
      .returning();

    activeEventId = insertedEvents[0]?.id ?? '';
    deletedCancelledEventId = insertedEvents[1]?.id ?? '';

    await ctx.db.insert(bookings).values([
      {
        userId: aliceId,
        eventId: deletedCancelledEventId,
        tickets: 2,
        unitPricePaise: 35000,
        totalPricePaise: 70000,
        status: 'cancelled',
        bookedAt: new Date('2026-11-20T10:00:00.000Z'),
        cancelledAt: new Date('2026-11-25T10:00:00.000Z'),
      },
      {
        userId: aliceId,
        eventId: activeEventId,
        tickets: 3,
        unitPricePaise: 60000,
        totalPricePaise: 180000,
        status: 'confirmed',
        bookedAt: new Date('2026-12-12T12:00:00.000Z'),
      },
      {
        userId: bobId,
        eventId: activeEventId,
        tickets: 1,
        unitPricePaise: 60000,
        totalPricePaise: 60000,
        status: 'confirmed',
        bookedAt: new Date('2026-12-13T09:00:00.000Z'),
      },
    ]);
  });

  afterAll(async () => {
    await ctx?.close();
    await container?.shutdown();
  });

  it('requires authentication and returns only the caller bookings sorted newest first with embedded deleted event summary', async () => {
    if (!container) throw new Error('Container not initialized');

    await request(container.app).get('/api/bookings/me').expect(401);

    const aliceRes = await request(container.app)
      .get('/api/bookings/me')
      .auth(aliceToken, { type: 'bearer' })
      .expect(200);

    const aliceBody = aliceRes.body as {
      total: number;
      items: Array<{
        totalPricePaise: number;
        status: string;
        cancellable: boolean;
        event: { code: string };
      }>;
    };
    expect(aliceBody.total).toBe(2);
    expect(aliceBody.items.map((item) => item.event.code)).toEqual(['ME-UP', 'ME-DEL']);
    expect(aliceBody.items[0]).toMatchObject({
      totalPricePaise: 180000,
      status: 'confirmed',
      cancellable: true,
    });
    expect(aliceBody.items[1]).toMatchObject({
      totalPricePaise: 70000,
      status: 'cancelled',
      cancellable: false,
      event: { code: 'ME-DEL' },
    });

    const bobRes = await request(container.app)
      .get('/api/bookings/me')
      .auth(bobToken, { type: 'bearer' })
      .expect(200);
    expect((bobRes.body as { items: unknown[] }).items).toHaveLength(1);
  });
});
