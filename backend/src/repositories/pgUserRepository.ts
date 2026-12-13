import { AppError } from '../domain/errors.js';
import type { User } from '../domain/user.js';
import type { AppDatabase } from '../db/drizzle.js';
import type { CreateUserInput, UserRepository } from './userRepository.js';

export class PgUserRepository implements UserRepository {
  constructor(private readonly db: AppDatabase) {}

  findByEmail(_email: string): Promise<User | null> {
    return Promise.reject(
      new AppError(501, 'NOT_IMPLEMENTED', `Not implemented (${typeof this.db})`),
    );
  }

  findById(_id: string): Promise<User | null> {
    return Promise.reject(
      new AppError(501, 'NOT_IMPLEMENTED', `Not implemented (${typeof this.db})`),
    );
  }

  create(_input: CreateUserInput): Promise<User> {
    return Promise.reject(
      new AppError(501, 'NOT_IMPLEMENTED', `Not implemented (${typeof this.db})`),
    );
  }
}
