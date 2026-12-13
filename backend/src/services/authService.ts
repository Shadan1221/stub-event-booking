import { AppError } from '../domain/errors.js';
import type { PublicUser } from '../domain/user.js';
import type { UserRepository } from '../repositories/userRepository.js';
import type { PasswordHasher, TokenService } from './ports.js';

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

  register(_input: RegisterInput): Promise<AuthResult> {
    const deps = `${this.userRepository.constructor.name}:${this.passwordHasher.constructor.name}:${this.tokenService.constructor.name}`;
    return Promise.reject(
      new AppError(501, 'NOT_IMPLEMENTED', `Register not implemented (${deps})`),
    );
  }
}
