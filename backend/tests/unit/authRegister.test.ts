import { beforeEach, describe, expect, it } from 'vitest';
import { EmailTakenError, ValidationError } from '../../src/domain/errors.js';
import type { User } from '../../src/domain/user.js';
import type { CreateUserInput, UserRepository } from '../../src/repositories/userRepository.js';
import { AuthService } from '../../src/services/authService.js';
import type { AuthTokenPayload, PasswordHasher, TokenService } from '../../src/services/ports.js';

class FakeUserRepository implements UserRepository {
  public readonly users: User[] = [];
  private seq = 1;

  findByEmail(email: string): Promise<User | null> {
    return Promise.resolve(this.users.find((u) => u.email === email) ?? null);
  }

  findById(id: string): Promise<User | null> {
    return Promise.resolve(this.users.find((u) => u.id === id) ?? null);
  }

  create(input: CreateUserInput): Promise<User> {
    const existing = this.users.find((u) => u.email === input.email);
    if (existing) {
      return Promise.reject(new EmailTakenError(input.email));
    }
    const now = new Date('2026-12-13T10:00:00.000Z');
    const created: User = {
      id: `00000000-0000-0000-0000-00000000000${String(this.seq++)}`,
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: now,
      updatedAt: now,
    };
    this.users.push(created);
    return Promise.resolve(created);
  }
}

class FakePasswordHasher implements PasswordHasher {
  hash(plain: string): Promise<string> {
    return Promise.resolve(`hashed::${plain}`);
  }

  verify(hash: string, plain: string): Promise<boolean> {
    return Promise.resolve(hash === `hashed::${plain}`);
  }
}

class FakeTokenService implements TokenService {
  sign(payload: AuthTokenPayload): string {
    return `token:${payload.sub}:${payload.role}`;
  }

  verify(token: string): AuthTokenPayload {
    const [, sub = '', role = 'USER'] = token.split(':');
    return { sub, role: role as AuthTokenPayload['role'] };
  }
}

describe('AuthService.register', () => {
  let userRepo: FakeUserRepository;
  let hasher: FakePasswordHasher;
  let tokenService: FakeTokenService;
  let authService: AuthService;

  beforeEach(() => {
    userRepo = new FakeUserRepository();
    hasher = new FakePasswordHasher();
    tokenService = new FakeTokenService();
    authService = new AuthService(userRepo, hasher, tokenService);
  });

  it('registers a new user, normalizes email, hashes password, and excludes passwordHash', async () => {
    const result = await authService.register({
      name: '  Aarav Mehta  ',
      email: '  Aarav.Mehta@Example.COM  ',
      password: 'CorrectHorseBattery1!',
    });

    expect(result.user).toEqual({
      id: expect.any(String) as string,
      name: 'Aarav Mehta',
      email: 'aarav.mehta@example.com',
      role: 'USER',
    });
    expect(result.token).toBe(`token:${result.user.id}:USER`);
    expect('passwordHash' in result.user).toBe(false);

    const stored = await userRepo.findByEmail('aarav.mehta@example.com');
    expect(stored?.passwordHash).toBe('hashed::CorrectHorseBattery1!');
    expect(stored?.passwordHash).not.toBe('CorrectHorseBattery1!');
  });

  it('always forces role to USER even if caller attempts to pass ADMIN', async () => {
    const result = await authService.register({
      name: 'Privilege Escalation Attempt',
      email: 'hacker@example.com',
      password: 'StrongPassword123!',
      role: 'ADMIN',
    });

    expect(result.user.role).toBe('USER');
    const stored = await userRepo.findByEmail('hacker@example.com');
    expect(stored?.role).toBe('USER');
  });

  it('rejects duplicate email case-insensitively with EmailTakenError', async () => {
    await authService.register({
      name: 'First User',
      email: 'duplicate@example.com',
      password: 'StrongPassword123!',
    });

    await expect(
      authService.register({
        name: 'Second User',
        email: 'DUPLICATE@example.com',
        password: 'AnotherPassword123!',
      }),
    ).rejects.toBeInstanceOf(EmailTakenError);
  });

  it('rejects blank name, invalid email, and short password with ValidationError', async () => {
    await expect(
      authService.register({
        name: '   ',
        email: 'valid@example.com',
        password: 'StrongPassword123!',
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      authService.register({
        name: 'Valid Name',
        email: 'not-an-email',
        password: 'StrongPassword123!',
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      authService.register({
        name: 'Valid Name',
        email: 'valid@example.com',
        password: 'short',
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    expect(userRepo.users).toHaveLength(0);
  });
});
