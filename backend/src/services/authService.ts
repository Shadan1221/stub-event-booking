import { z } from 'zod';
import { EmailTakenError, InvalidCredentialsError, UnauthorizedError } from '../domain/errors.js';
import { toPublicUser, type PublicUser, type User } from '../domain/user.js';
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

const loginSchema = z.object({
  email: registerSchema.shape.email,
  password: z.string().min(1).max(128),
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

    return this.issueSession(created);
  }

  /** Checks the supplied credentials and issues a session for the stored account. */
  async login(input: unknown): Promise<AuthResult> {
    const { email, password } = parseOrThrow(loginSchema, input, 'Invalid login payload');
    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      // Keep the password hashing cost on both credential-failure paths.
      await this.passwordHasher.hash(password);
      throw new InvalidCredentialsError();
    }
    if (!(await this.passwordHasher.verify(user.passwordHash, password))) {
      throw new InvalidCredentialsError();
    }
    return this.issueSession(user);
  }

  /** Resolves the signed subject to its current profile and role on each protected request. */
  async authenticate(token: string): Promise<PublicUser> {
    let userId: string;
    try {
      userId = this.tokenService.verify(token).sub;
    } catch {
      throw new UnauthorizedError();
    }
    const user = await this.userRepository.findById(userId);
    if (!user) throw new UnauthorizedError();
    return toPublicUser(user);
  }

  private issueSession(user: User): AuthResult {
    return {
      token: this.tokenService.sign({ sub: user.id, role: user.role }),
      user: toPublicUser(user),
    };
  }
}
