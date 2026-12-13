import { Router } from 'express';
import type { Clock } from '../../domain/clock.js';

export interface DbHealthProbe {
  checkHealth(): Promise<boolean>;
}

async function isDbHealthy(dbProbe: DbHealthProbe): Promise<boolean> {
  try {
    return await dbProbe.checkHealth();
  } catch {
    return false;
  }
}

export function createHealthRouter(clock: Clock, dbProbe: DbHealthProbe): Router {
  const router = Router();

  router.get('/health', async (_req, res) => {
    const dbUp = await isDbHealthy(dbProbe);
    const timestamp = clock.now().toISOString();

    if (!dbUp) {
      res.status(503).json({ status: 'degraded', db: 'down', timestamp });
      return;
    }

    res.status(200).json({ status: 'ok', db: 'up', timestamp });
  });

  return router;
}
