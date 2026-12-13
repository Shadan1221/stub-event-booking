import type { Request, RequestHandler } from 'express';
import { AppError, UnauthorizedError } from '../../domain/errors.js';
import type { PublicUser, UserRole } from '../../domain/user.js';
import type { AuthService } from '../../services/authService.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: PublicUser;
  }
}

export function authenticatedUser(req: Request): PublicUser {
  if (!req.user) throw new UnauthorizedError();
  return req.user;
}

export function requireAuth(authService: AuthService): RequestHandler {
  return async (req, _res, next) => {
    const token = /^Bearer +([^\s]+)$/i.exec(req.get('Authorization') ?? '')?.[1];
    if (!token) throw new UnauthorizedError();
    req.user = await authService.authenticate(token);
    next();
  };
}

export function requireRole(role: UserRole): RequestHandler {
  return (req, _res, next) => {
    if (authenticatedUser(req).role !== role) {
      throw new AppError(403, 'FORBIDDEN', 'Insufficient permissions');
    }
    next();
  };
}
