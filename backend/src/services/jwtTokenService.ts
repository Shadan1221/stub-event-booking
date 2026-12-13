import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import type { AuthTokenPayload, TokenService } from './ports.js';

const tokenPayloadSchema = z.object({
  sub: z.string().min(1),
  role: z.enum(['USER', 'ADMIN']),
});

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: SignOptions['expiresIn'],
  ) {}

  sign(payload: AuthTokenPayload): string {
    return jwt.sign({ role: payload.role }, this.secret, {
      subject: payload.sub,
      expiresIn: this.expiresIn,
    });
  }

  verify(token: string): AuthTokenPayload {
    const decoded: unknown = jwt.verify(token, this.secret);
    const parsed = tokenPayloadSchema.safeParse(decoded);
    if (!parsed.success) {
      throw new Error('Invalid token payload');
    }
    return parsed.data;
  }
}
