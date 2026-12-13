import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Clock } from './domain/clock.js';
import {
  createErrorHandler,
  notFoundHandler,
  type ErrorLogger,
} from './http/middleware/errorHandler.js';

export interface DbHealthProbe {
  checkHealth(): Promise<boolean>;
}

export interface AppDependencies {
  clock: Clock;
  dbProbe: DbHealthProbe;
  corsOrigin: string;
  logger?: ErrorLogger;
}

async function isDbHealthy(dbProbe: DbHealthProbe): Promise<boolean> {
  try {
    return await dbProbe.checkHealth();
  } catch {
    return false;
  }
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
  app.use(express.json());

  app.get('/api/health', async (_req, res) => {
    const dbUp = await isDbHealthy(deps.dbProbe);
    const timestamp = deps.clock.now().toISOString();

    if (!dbUp) {
      res.status(503).json({ status: 'degraded', db: 'down', timestamp });
      return;
    }

    res.status(200).json({ status: 'ok', db: 'up', timestamp });
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler(deps.logger));

  return app;
}
