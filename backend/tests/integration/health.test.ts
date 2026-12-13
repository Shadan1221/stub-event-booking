import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import type { Clock } from '../../src/domain/clock.js';
import { ConflictError } from '../../src/domain/errors.js';
import { errorHandler, notFoundHandler } from '../../src/http/middleware/errorHandler.js';

const fixedClock: Clock = {
  now: () => new Date('2026-12-13T10:00:00.000Z'),
};

describe('Slice 0 — Health & Error Middleware', () => {
  it('GET /api/health returns 200 with ok status and UTC timestamp when DB is up', async () => {
    const app = createApp({
      clock: fixedClock,
      dbProbe: { checkHealth: () => Promise.resolve(true) },
      corsOrigin: 'http://localhost:5173',
    });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      db: 'up',
      timestamp: '2026-12-13T10:00:00.000Z',
    });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('GET /api/health returns 503 degraded when DB probe returns false or rejects', async () => {
    const appFalse = createApp({
      clock: fixedClock,
      dbProbe: { checkHealth: () => Promise.resolve(false) },
      corsOrigin: 'http://localhost:5173',
    });

    const resFalse = await request(appFalse).get('/api/health');
    expect(resFalse.status).toBe(503);
    expect(resFalse.body).toEqual({
      status: 'degraded',
      db: 'down',
      timestamp: '2026-12-13T10:00:00.000Z',
    });

    const appReject = createApp({
      clock: fixedClock,
      dbProbe: { checkHealth: () => Promise.reject(new Error('connection refused')) },
      corsOrigin: 'http://localhost:5173',
    });

    const resReject = await request(appReject).get('/api/health');
    expect(resReject.status).toBe(503);
    expect(resReject.body).toEqual({
      status: 'degraded',
      db: 'down',
      timestamp: '2026-12-13T10:00:00.000Z',
    });
  });

  it('returns consistent 404 JSON envelope for unknown routes', async () => {
    const app = createApp({
      clock: fixedClock,
      dbProbe: { checkHealth: () => Promise.resolve(true) },
      corsOrigin: 'http://localhost:5173',
    });

    const res = await request(app).get('/api/nonexistent');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route GET /api/nonexistent not found',
      },
    });
  });

  it('maps AppError subclasses and hides internal details on unexpected errors', async () => {
    const testApp = express();
    testApp.get('/conflict', () => {
      throw new ConflictError('EVENT_CODE_TAKEN', 'Event code already exists', {
        code: 'CON-101',
      });
    });
    testApp.get('/unexpected', () => {
      throw new Error('sensitive postgres password leak');
    });
    testApp.use(notFoundHandler);
    testApp.use(errorHandler);

    const conflictRes = await request(testApp).get('/conflict');
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body).toEqual({
      error: {
        code: 'EVENT_CODE_TAKEN',
        message: 'Event code already exists',
        details: { code: 'CON-101' },
      },
    });

    const boomRes = await request(testApp).get('/unexpected');
    expect(boomRes.status).toBe(500);
    expect(boomRes.body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
    });
  });
});
