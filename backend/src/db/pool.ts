import { Pool } from 'pg';
import type { DbHealthProbe } from '../http/routes/healthRouter.js';

export function createDbPool(databaseUrl: string): Pool {
  return new Pool({
    connectionString: databaseUrl,
    max: 10,
  });
}

export class PgHealthProbe implements DbHealthProbe {
  constructor(private readonly pool: Pool) {}

  async checkHealth(): Promise<boolean> {
    const result = await this.pool.query('SELECT 1');
    return result.rowCount === 1;
  }
}
