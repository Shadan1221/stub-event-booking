import type { Express } from 'express';
import type { SignOptions } from 'jsonwebtoken';
import type { Pool } from 'pg';
import type { Logger } from 'pino';
import { createApp } from './app.js';
import type { EnvConfig } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createDrizzleDb } from './db/drizzle.js';
import { createDbPool, PgHealthProbe } from './db/pool.js';
import { SystemClock } from './domain/clock.js';
import { PgBookingRepository } from './repositories/pgBookingRepository.js';
import { PgEventRepository } from './repositories/pgEventRepository.js';
import { PgUserRepository } from './repositories/pgUserRepository.js';
import { Argon2PasswordHasher } from './services/argon2PasswordHasher.js';
import { AuthService } from './services/authService.js';
import { BookingService } from './services/bookingService.js';
import { EventService } from './services/eventService.js';
import { JwtTokenService } from './services/jwtTokenService.js';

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
  const db = createDrizzleDb(pool);
  const dbProbe = new PgHealthProbe(pool);
  const clock = new SystemClock();

  const userRepository = new PgUserRepository(db);
  const passwordHasher = new Argon2PasswordHasher();
  const tokenService = new JwtTokenService(
    env.JWT_SECRET,
    env.JWT_EXPIRES_IN as NonNullable<SignOptions['expiresIn']>,
  );
  const authService = new AuthService(userRepository, passwordHasher, tokenService);
  const eventRepository = new PgEventRepository(db);
  const eventService = new EventService(eventRepository, clock);
  const bookingRepository = new PgBookingRepository(db);
  const bookingService = new BookingService(bookingRepository, clock);

  const app = createApp({
    clock,
    dbProbe,
    corsOrigin: env.CORS_ORIGIN,
    logger,
    authService,
    eventService,
    bookingService,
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
