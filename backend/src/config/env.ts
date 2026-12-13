import { z } from 'zod';

const nodeEnvSchema = z.enum(['development', 'test', 'production']);
const logLevelSchema = z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']);

const envSchema = z.object({
  NODE_ENV: nodeEnvSchema.default('development'),
  PORT: z.preprocess((val) => {
    if (val === undefined) {
      return 3001;
    }
    if (typeof val === 'string' && val.trim() === '') {
      return Number.NaN;
    }
    return Number(val);
  }, z.number().int().min(1).max(65535)),
  DATABASE_URL: z.string().trim().min(1, 'DATABASE_URL is required'),
  TEST_DATABASE_URL: z.string().trim().min(1).optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().trim().min(1).default('1d'),
  CORS_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),
  LOG_LEVEL: logLevelSchema.default('info'),
});

export type EnvConfig = z.infer<typeof envSchema>;
export type NodeEnv = EnvConfig['NODE_ENV'];
export type LogLevel = EnvConfig['LOG_LEVEL'];

/**
 * Validates and parses environment variables at startup so misconfigured deployments fail fast.
 */
export function parseEnv(rawEnv: NodeJS.ProcessEnv): EnvConfig {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return result.data;
}
