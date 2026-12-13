import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { SystemClock } from '../../src/domain/clock.js';

describe('GET /api/docs and /api/docs.json', () => {
  const app = createApp({
    clock: new SystemClock(),
    dbProbe: { checkHealth: () => Promise.resolve(true) },
    corsOrigin: 'http://localhost:5173',
  });

  it('serves OpenAPI specification JSON and public Swagger UI HTML', async () => {
    const jsonRes = await request(app).get('/api/docs.json').expect(200);
    const spec = jsonRes.body as {
      openapi: string;
      info: { title: string };
      paths: Record<string, unknown>;
    };

    expect(spec.openapi).toBe('3.0.3');
    expect(spec.info.title).toBe('Stub Event Ticket Booking API');
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining([
        '/api/auth/register',
        '/api/auth/login',
        '/api/events',
        '/api/events/{id}/book',
        '/api/bookings/me',
        '/api/bookings/{id}/cancel',
      ]),
    );

    const uiRes = await request(app).get('/api/docs/').expect(200);
    expect(uiRes.text).toContain('Swagger');
  });
});
