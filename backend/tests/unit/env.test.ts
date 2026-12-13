import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const validBaseEnv: NodeJS.ProcessEnv = {
  DATABASE_URL: 'postgresql://stub:stub_dev_password@localhost:5432/stub_dev',
  JWT_SECRET: 'super-secret-jwt-key-at-least-32-chars',
  CORS_ORIGIN: 'http://localhost:5173',
};

describe('parseEnv', () => {
  it('parses a valid minimal environment and applies safe defaults', () => {
    const config = parseEnv(validBaseEnv);

    expect(config.NODE_ENV).toBe('development');
    expect(config.PORT).toBe(3001);
    expect(config.DATABASE_URL).toBe(validBaseEnv.DATABASE_URL);
    expect(config.JWT_EXPIRES_IN).toBe('1d');
    expect(config.LOG_LEVEL).toBe('info');
  });

  it('coerces a valid string PORT to a positive integer', () => {
    const config = parseEnv({ ...validBaseEnv, PORT: '4000', NODE_ENV: 'production' });

    expect(config.PORT).toBe(4000);
    expect(config.NODE_ENV).toBe('production');
  });

  it('throws when DATABASE_URL is missing', () => {
    expect(() =>
      parseEnv({
        JWT_SECRET: validBaseEnv.JWT_SECRET,
      }),
    ).toThrow(/DATABASE_URL/);
  });

  it('throws when JWT_SECRET is shorter than 32 characters', () => {
    expect(() =>
      parseEnv({
        ...validBaseEnv,
        JWT_SECRET: 'too-short-secret',
      }),
    ).toThrow(/JWT_SECRET/);
  });

  it('throws when PORT is invalid or out of range', () => {
    expect(() => parseEnv({ ...validBaseEnv, PORT: 'not-a-port' })).toThrow(/PORT/);
    expect(() => parseEnv({ ...validBaseEnv, PORT: '0' })).toThrow(/PORT/);
    expect(() => parseEnv({ ...validBaseEnv, PORT: '70000' })).toThrow(/PORT/);
  });
});
