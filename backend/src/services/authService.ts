import { z } from 'zod';
import { EmailTakenError, ValidationError } from '../domain/errors.js';
import { toPublicUser, type PublicUser } from '../domain/user.js';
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

export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  /**
   * Registers a new attendee account with role strictly forced to USER.
   */
  async register(input: unknown): Promise<AuthResult> {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError('Invalid registration payload', z.treeifyError(parsed.error));
    }

    const { name, email, password } = parsed.data;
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
