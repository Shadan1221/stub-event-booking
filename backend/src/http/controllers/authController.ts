import type { RequestHandler } from 'express';
import type { AuthService } from '../../services/authService.js';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  readonly register: RequestHandler = (_req, res) => {
    res.status(501).json({
      error: {
        code: 'NOT_IMPLEMENTED',
        message: `Register not implemented (${this.authService.constructor.name})`,
      },
    });
  };
}
