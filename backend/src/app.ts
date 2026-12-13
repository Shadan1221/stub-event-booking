import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import type { Clock } from './domain/clock.js';
import { createErrorHandler, notFoundHandler } from './http/middleware/errorHandler.js';
import { createRequestLogger } from './http/middleware/requestLogger.js';
import { createHealthRouter, type DbHealthProbe } from './http/routes/healthRouter.js';

export type { DbHealthProbe };

export interface AppDependencies {
  clock: Clock;
  dbProbe: DbHealthProbe;
  corsOrigin: string;
  logger?: Logger;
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

  app.use(notFoundHandler);
  app.use(createErrorHandler(deps.logger));

  return app;
}
