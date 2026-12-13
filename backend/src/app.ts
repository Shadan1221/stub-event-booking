import express, { type Express } from 'express';
import type { Clock } from './domain/clock.js';

export interface DbHealthProbe {
  checkHealth(): Promise<boolean>;
}

export interface AppDependencies {
  clock: Clock;
  dbProbe: DbHealthProbe;
  corsOrigin: string;
}

export function createApp(_deps: AppDependencies): Express {
  const app = express();
  app.use((_req, res) => {
    res.status(501).json({ error: { code: 'NOT_IMPLEMENTED', message: 'Not implemented' } });
  });
  return app;
}
