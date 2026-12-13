import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { AuthController } from '../controllers/authController.js';

export function createAuthRouter(controller: AuthController, rateLimitMax = 30): Router {
  const router = Router();
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many authentication attempts. Please try again later.',
        },
      });
    },
  });

  router.use(authLimiter);
  router.post('/register', controller.register);
  return router;
}
