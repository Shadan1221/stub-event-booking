import type { RequestHandler } from 'express';
import type { AuthService } from '../../services/authService.js';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  readonly register: RequestHandler = async (req, res) => {
    const result = await this.authService.register(req.body);
    res.status(201).json(result);
  };
}
