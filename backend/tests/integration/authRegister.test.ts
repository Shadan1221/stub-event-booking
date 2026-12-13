import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import type { Clock } from '../../src/domain/clock.js';
import { PgHealthProbe } from '../../src/db/pool.js';
import { PgUserRepository } from '../../src/repositories/pgUserRepository.js';
import { AuthService } from '../../src/services/authService.js';
import type { AuthTokenPayload, PasswordHasher, TokenService } from '../../src/services/ports.js';
import { setupTestDb, type TestDbContext } from './helpers/testDb.js';

const fixedClock: Clock = {
  now: () => new Date('2026-12-13T10:00:00.000Z'),
};

class StubHasher implements PasswordHasher {
  hash(plain: string): Promise<string> {
    return Promise.resolve(`$argon2id$stub$${plain}`);
  }
  verify(hash: string, plain: string): Promise<boolean> {
    return Promise.resolve(hash === `$argon2id$stub$${plain}`);
  }
}

class StubTokens implements TokenService {
  sign(payload: AuthTokenPayload): string {
    return `jwt.${payload.sub}.${payload.role}`;
  }
  verify(token: string): AuthTokenPayload {
    const [, sub = '', role = 'USER'] = token.split('.');
    return { sub, role: role as AuthTokenPayload['role'] };
  }
}

describe('POST /api/auth/register (Postgres integration)', () => {
  let ctx: TestDbContext;

  beforeAll(async () => {
    ctx = await setupTestDb();
  });

  beforeEach(async () => {
    await ctx.truncateAll();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('persists user with USER role, hides passwordHash, and rejects duplicate email with 409', async () => {
    const userRepo = new PgUserRepository(ctx.db);
    const authService = new AuthService(userRepo, new StubHasher(), new StubTokens());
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
    const body = res1.body as { user: Record<string, unknown> };
    expect(body.user['passwordHash']).toBeUndefined();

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
    const userRepo = new PgUserRepository(ctx.db);
    const authService = new AuthService(userRepo, new StubHasher(), new StubTokens());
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
});
