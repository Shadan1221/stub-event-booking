import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import swaggerUi from 'swagger-ui-express';
import type { Clock } from './domain/clock.js';
import { openApiSpec } from './http/docs/openApiSpec.js';
import { requireAuth } from './http/middleware/authorize.js';
import { createErrorHandler, notFoundHandler } from './http/middleware/errorHandler.js';
import { createRequestLogger } from './http/middleware/requestLogger.js';
import { AuthController } from './http/controllers/authController.js';
import { BookingController } from './http/controllers/bookingController.js';
import { EventController } from './http/controllers/eventController.js';
import { createAuthRouter } from './http/routes/authRouter.js';
import { createBookingRouter } from './http/routes/bookingRouter.js';
import { createEventRouter } from './http/routes/eventRouter.js';
import { createHealthRouter, type DbHealthProbe } from './http/routes/healthRouter.js';
import type { AuthService } from './services/authService.js';
import type { BookingService } from './services/bookingService.js';
import type { EventService } from './services/eventService.js';

export type { DbHealthProbe };

export interface AppDependencies {
  clock: Clock;
  dbProbe: DbHealthProbe;
  corsOrigin: string;
  logger?: Logger;
  authService?: AuthService;
  eventService?: EventService;
  bookingService?: BookingService;
  authRateLimitMax?: number;
}

export function createApp(deps: AppDependencies): Express {
  const app = express();
  const allowedOrigins = deps.corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins,
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  if (deps.logger) {
    app.use(createRequestLogger(deps.logger));
  }

  app.use('/api', createHealthRouter(deps.clock, deps.dbProbe));
  app.get('/api/docs.json', (_req, res) => {
    res.status(200).json(openApiSpec);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  if (deps.authService) {
    const authenticate = requireAuth(deps.authService);
    const bookingController = deps.bookingService
      ? new BookingController(deps.bookingService)
      : undefined;

    app.use(
      '/api/auth',
      createAuthRouter(new AuthController(deps.authService), authenticate, deps.authRateLimitMax),
    );

    if (deps.eventService) {
      app.use(
        '/api/events',
        createEventRouter(new EventController(deps.eventService), authenticate, bookingController),
      );
    }

    if (bookingController) {
      app.use('/api/bookings', createBookingRouter(bookingController, authenticate));
    }
  }

  app.use(notFoundHandler);
  app.use(createErrorHandler(deps.logger));

  return app;
}
