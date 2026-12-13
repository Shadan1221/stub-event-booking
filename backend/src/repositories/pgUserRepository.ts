import { eq } from 'drizzle-orm';
import type { AppDatabase } from '../db/drizzle.js';
import { users } from '../db/schema.js';
import { EmailTakenError } from '../domain/errors.js';
import type { User } from '../domain/user.js';
import type { CreateUserInput, UserRepository } from './userRepository.js';

function isUniqueViolation(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) {
    return false;
  }
  const pgErr = err as { code?: unknown; cause?: { code?: unknown } };
  return pgErr.code === '23505' || pgErr.cause?.code === '23505';
}

export class PgUserRepository implements UserRepository {
  constructor(private readonly db: AppDatabase) {}

  async findByEmail(email: string): Promise<User | null> {
    const [row] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return row ?? null;
  }

  async findById(id: string): Promise<User | null> {
    const [row] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ?? null;
  }

  async create(input: CreateUserInput): Promise<User> {
    try {
      const [created] = await this.db
        .insert(users)
        .values({
          name: input.name,
          email: input.email,
          passwordHash: input.passwordHash,
          role: input.role,
        })
        .returning();

      if (!created) {
        throw new Error('Failed to insert user record');
      }
      return created;
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new EmailTakenError(input.email);
      }
      throw err;
    }
  }
}
