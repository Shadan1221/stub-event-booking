import type { RequestHandler } from 'express';
import { AppError } from '../../domain/errors.js';
import type { UserRole } from '../../domain/user.js';
import type { AuthService } from '../../services/authService.js';

// RED checkpoint: keep protected handlers closed until the session tests pass.
export function requireAuth(_authService: AuthService): RequestHandler {
  return (_req, _res, next) => {
    next(new AppError(501, 'NOT_IMPLEMENTED', 'Authentication pending'));
  };
}

export function requireRole(_role: UserRole): RequestHandler {
  return (_req, _res, next) => {
    next(new AppError(501, 'NOT_IMPLEMENTED', 'Role check pending'));
  };
}
