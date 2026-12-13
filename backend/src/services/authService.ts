import { z } from 'zod';
import { EmailTakenError } from '../domain/errors.js';
import { toPublicUser, type PublicUser } from '../domain/user.js';
import { parseOrThrow } from '../domain/validation.js';
import type { UserRepository } from '../repositories/userRepository.js';
import type { PasswordHasher, TokenService } from './ports.js';

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120, 'Name is too long'),
  email: z.string().trim().toLowerCase().max(255).pipe(z.email('Valid email is required')),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
});

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: unknown;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

/**
 * Handles authentication use cases while enforcing domain security invariants.
 */
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  /**
   * Registers a new attendee account.
   * Role is strictly forced to USER regardless of any caller-supplied role field.
   */
  async register(input: unknown): Promise<AuthResult> {
    const { name, email, password } = parseOrThrow(
      registerSchema,
      input,
      'Invalid registration payload',
    );

    const existing = await this.userRepository.findByEmail(email);
    if (existing) {
      throw new EmailTakenError(email);
    }

    const passwordHash = await this.passwordHasher.hash(password);
    const created = await this.userRepository.create({
      name,
      email,
      passwordHash,
      role: 'USER',
    });

    const token = this.tokenService.sign({ sub: created.id, role: created.role });
    return {
      token,
      user: toPublicUser(created),
    };
  }
}
