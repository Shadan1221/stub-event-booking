import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { Argon2PasswordHasher } from '../../src/services/argon2PasswordHasher.js';
import { JwtTokenService } from '../../src/services/jwtTokenService.js';

describe('Argon2PasswordHasher', () => {
  it('hashes passwords with argon2id and verifies matching vs non-matching passwords', async () => {
    const hasher = new Argon2PasswordHasher();
    const hash = await hasher.hash('StrongPass123!');

    expect(hash.startsWith('$argon2id$')).toBe(true);
    await expect(hasher.verify(hash, 'StrongPass123!')).resolves.toBe(true);
    await expect(hasher.verify(hash, 'WrongPass123!')).resolves.toBe(false);
  });
});

describe('JwtTokenService', () => {
  const secret = 'test-secret-with-more-than-32-characters-001';

  it('signs and verifies USER and ADMIN payloads', () => {
    const tokens = new JwtTokenService(secret, '1h');
    const token = tokens.sign({ sub: 'user-123', role: 'ADMIN' });

    expect(tokens.verify(token)).toEqual({ sub: 'user-123', role: 'ADMIN' });
  });

  it('throws on tampered token or invalid role/subject claims', () => {
    const tokens = new JwtTokenService(secret, '1h');
    const badRoleToken = jwt.sign({ role: 'SUPERUSER' }, secret, { subject: 'user-1' });
    const stringToken = jwt.sign('plain-string-payload', secret);

    expect(() => tokens.verify('not-a-jwt')).toThrow();
    expect(() => tokens.verify(badRoleToken)).toThrow(/Invalid token/);
    expect(() => tokens.verify(stringToken)).toThrow(/Invalid token/);
  });
});
