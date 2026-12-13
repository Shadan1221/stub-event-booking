import type { Express } from 'express';
import type { Pool } from 'pg';
import type { Logger } from 'pino';
import { createApp } from './app.js';
import type { EnvConfig } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createDbPool, PgHealthProbe } from './db/pool.js';
import { SystemClock } from './domain/clock.js';

export interface AppContainer {
  app: Express;
  pool: Pool;
  logger: Logger;
  shutdown(): Promise<void>;
}

/**
 * Composition root wiring infrastructure implementations into application boundaries.
 */
export function buildContainer(env: EnvConfig): AppContainer {
  const logger = createLogger(env.LOG_LEVEL);
  const pool = createDbPool(env.DATABASE_URL);
  const dbProbe = new PgHealthProbe(pool);
  const clock = new SystemClock();

  const app = createApp({
    clock,
    dbProbe,
    corsOrigin: env.CORS_ORIGIN,
    logger,
  });

  return {
    app,
    pool,
    logger,
    async shutdown() {
      await pool.end();
    },
  };
}
