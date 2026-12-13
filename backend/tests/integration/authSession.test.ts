import express, { type Express } from 'express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { SystemClock } from '../../src/domain/clock.js';
import { requireAuth, requireRole } from '../../src/http/middleware/authorize.js';
import { errorHandler } from '../../src/http/middleware/errorHandler.js';
import { PgUserRepository } from '../../src/repositories/pgUserRepository.js';
import { Argon2PasswordHasher } from '../../src/services/argon2PasswordHasher.js';
import { AuthService, type AuthResult } from '../../src/services/authService.js';
import { JwtTokenService } from '../../src/services/jwtTokenService.js';
import { setupTestDb, type TestDbContext } from './helpers/testDb.js';

describe('Login and protected sessions (Postgres integration)', () => {
  const secret = 'session-integration-test-signing-key-only';
  const tokens = new JwtTokenService(secret, '1h');
  const credentials = { email: 'ira@example.test', password: 'Ira Test Password' };
  let ctx: TestDbContext | undefined;
  let app: Express;
  let backstage: Express;
  let attendee: AuthResult;
  let adminToken: string;

  beforeAll(async () => {
    ctx = await setupTestDb();
    await ctx.truncateAll();
    const users = new PgUserRepository(ctx.db);
    const hasher = new Argon2PasswordHasher();
    const auth = new AuthService(users, hasher, tokens);
    app = createApp({
      authService: auth,
      clock: new SystemClock(),
      dbProbe: { checkHealth: () => Promise.resolve(true) },
      corsOrigin: 'http://localhost:5173',
    });
    attendee = await auth.register({ name: 'Ira Sen', ...credentials });
    const admin = await users.create({
      name: 'Box Office',
      email: 'boxoffice@example.test',
      passwordHash: await hasher.hash('Box Office Test Password'),
      role: 'ADMIN',
    });
    adminToken = tokens.sign({ sub: admin.id, role: admin.role });

    // Exercise the middleware together before the first admin event route exists.
    backstage = express();
    backstage.get('/backstage', requireAuth(auth), requireRole('ADMIN'), (_req, res) => {
      res.sendStatus(204);
    });
    backstage.use(errorHandler);
  });

  afterAll(async () => {
    await ctx?.close();
  });

  it('logs in with a normalized email and issues a token for the persisted account', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, email: '  Ira@Example.TEST  ' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ token: expect.any(String) as string, user: attendee.user });
    const { token } = res.body as AuthResult;
    expect(tokens.verify(token)).toEqual({ sub: attendee.user.id, role: 'USER' });
  });

  it('gives the same credential error for an unknown account and a wrong password', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, password: 'Incorrect password' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, email: 'absent@example.test' });
    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
      });
    }
  });

  it('reports a missing password as a validation error', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: credentials.email });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('hydrates the public profile from a registration token', async () => {
    const res = await request(app).get('/api/auth/me').auth(attendee.token, { type: 'bearer' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: attendee.user });
  });

  it('rejects a signed session when its account is absent from the database', async () => {
    const token = tokens.sign({ sub: randomUUID(), role: 'USER' });
    const res = await request(app).get('/api/auth/me').auth(token, { type: 'bearer' });
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it.each(['missing', 'malformed', 'expired'] as const)(
    'returns 401 when the session token is %s',
    async (kind) => {
      const req = request(app).get('/api/auth/me');
      if (kind === 'malformed') req.auth('invalid-token', { type: 'bearer' });
      if (kind === 'expired') {
        const expired = new JwtTokenService(secret, -60).sign({
          sub: attendee.user.id,
          role: 'USER',
        });
        req.auth(expired, { type: 'bearer' });
      }
      const res = await req;
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ error: { code: expect.any(String) as string } });
    },
  );

  it('refuses backstage access to a signed-in attendee', async () => {
    const res = await request(backstage).get('/backstage').auth(attendee.token, { type: 'bearer' });
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
  });

  it('admits a signed-in admin to backstage', async () => {
    const res = await request(backstage).get('/backstage').auth(adminToken, { type: 'bearer' });
    expect(res.status).toBe(204);
  });
});
