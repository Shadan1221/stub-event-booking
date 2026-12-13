export type NodeEnv = 'development' | 'test' | 'production';
export type LogLevel = 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';

export interface EnvConfig {
  NODE_ENV: NodeEnv;
  PORT: number;
  DATABASE_URL: string;
  TEST_DATABASE_URL?: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  CORS_ORIGIN: string;
  LOG_LEVEL: LogLevel;
}

/**
 * Validates and parses process environment variables at startup.
 * Stubbed for Slice 0 [RED].
 */
export function parseEnv(_rawEnv: NodeJS.ProcessEnv): EnvConfig {
  return {
    NODE_ENV: 'development',
    PORT: 0,
    DATABASE_URL: '',
    JWT_SECRET: '',
    JWT_EXPIRES_IN: '',
    CORS_ORIGIN: '',
    LOG_LEVEL: 'silent',
  };
}
