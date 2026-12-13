import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import type { Clock } from '../../src/domain/clock.js';
import { PgHealthProbe } from '../../src/db/pool.js';
import { PgUserRepository } from '../../src/repositories/pgUserRepository.js';
import { Argon2PasswordHasher } from '../../src/services/argon2PasswordHasher.js';
import { AuthService } from '../../src/services/authService.js';
import { JwtTokenService } from '../../src/services/jwtTokenService.js';
import { setupTestDb, type TestDbContext } from './helpers/testDb.js';

const fixedClock: Clock = {
  now: () => new Date('2026-12-13T10:00:00.000Z'),
};

const testJwtSecret = 'integration-test-jwt-secret-at-least-32-chars';

describe('POST /api/auth/register (Postgres integration)', () => {
  let ctx: TestDbContext | undefined;

  beforeAll(async () => {
    ctx = await setupTestDb();
  });

  beforeEach(async () => {
    await ctx?.truncateAll();
  });

  afterAll(async () => {
    await ctx?.close();
  });

  it('persists user with USER role, hides passwordHash, and rejects duplicate email with 409', async () => {
    if (!ctx) {
      throw new Error('Test DB not initialized');
    }
    const userRepo = new PgUserRepository(ctx.db);
    const tokenService = new JwtTokenService(testJwtSecret, '1h');
    const authService = new AuthService(userRepo, new Argon2PasswordHasher(), tokenService);
    const app = createApp({
      clock: fixedClock,
      dbProbe: new PgHealthProbe(ctx.pool),
      corsOrigin: 'http://localhost:5173',
      authService,
    });

    const res1 = await request(app).post('/api/auth/register').send({
      name: 'Zoya Khan',
      email: 'Zoya@Example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });

    expect(res1.status).toBe(201);
    expect(res1.body).toEqual({
      token: expect.any(String) as string,
      user: {
        id: expect.any(String) as string,
        name: 'Zoya Khan',
        email: 'zoya@example.com',
        role: 'USER',
      },
    });
    const body = res1.body as { token: string; user: Record<string, unknown> };
    expect(body.user['passwordHash']).toBeUndefined();
    expect(tokenService.verify(body.token)).toEqual({
      sub: body.user['id'],
      role: 'USER',
    });

    const resDup = await request(app).post('/api/auth/register').send({
      name: 'Zoya Duplicate',
      email: 'zoya@example.com',
      password: 'Password123!',
    });

    expect(resDup.status).toBe(409);
    expect(resDup.body).toEqual({
      error: {
        code: 'EMAIL_TAKEN',
        message: expect.stringContaining('zoya@example.com') as string,
      },
    });
  });

  it('returns 400 VALIDATION_ERROR on invalid payload', async () => {
    if (!ctx) {
      throw new Error('Test DB not initialized');
    }
    const userRepo = new PgUserRepository(ctx.db);
    const authService = new AuthService(
      userRepo,
      new Argon2PasswordHasher(),
      new JwtTokenService(testJwtSecret, '1h'),
    );
    const app = createApp({
      clock: fixedClock,
      dbProbe: new PgHealthProbe(ctx.pool),
      corsOrigin: 'http://localhost:5173',
      authService,
    });

    const res = await request(app).post('/api/auth/register').send({
      name: '',
      email: 'bad',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      error: {
        code: 'VALIDATION_ERROR',
      },
    });
  });

  it('returns 400 VALIDATION_ERROR on malformed JSON and 429 RATE_LIMITED when exceeding auth limit', async () => {
    if (!ctx) {
      throw new Error('Test DB not initialized');
    }
    const userRepo = new PgUserRepository(ctx.db);
    const authService = new AuthService(
      userRepo,
      new Argon2PasswordHasher(),
      new JwtTokenService(testJwtSecret, '1h'),
    );
    const app = createApp({
      clock: fixedClock,
      dbProbe: new PgHealthProbe(ctx.pool),
      corsOrigin: 'http://localhost:5173',
      authService,
      authRateLimitMax: 2,
    });

    const malformedRes = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"name": ');
    expect(malformedRes.status).toBe(400);
    expect(malformedRes.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Malformed JSON request body',
      },
    });

    await request(app).post('/api/auth/register').send({ name: '' });
    await request(app).post('/api/auth/register').send({ name: '' });
    const limitedRes = await request(app).post('/api/auth/register').send({ name: '' });
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.body).toMatchObject({
      error: {
        code: 'RATE_LIMITED',
      },
    });
  });
});
