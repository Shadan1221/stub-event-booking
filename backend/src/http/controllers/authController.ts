import type { RequestHandler } from 'express';
import type { AuthService } from '../../services/authService.js';
import { authenticatedUser } from '../middleware/authorize.js';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  readonly register: RequestHandler = async (req, res) => {
    const result = await this.authService.register(req.body);
    res.status(201).json(result);
  };

  readonly login: RequestHandler = async (req, res) => {
    const result = await this.authService.login(req.body);
    res.status(200).json(result);
  };

  readonly me: RequestHandler = (req, res) => {
    res.status(200).json({ user: authenticatedUser(req) });
  };
}
