import 'dotenv/config';
import { parseEnv } from './config/env.js';
import { buildContainer } from './container.js';

const env = parseEnv(process.env);
const container = buildContainer(env);

const server = container.app.listen(env.PORT, () => {
  container.logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Stub backend listening');
});

function handleShutdown(signal: string): void {
  container.logger.info({ signal }, 'Shutting down server');
  server.close(() => {
    void container.shutdown().finally(() => {
      process.exit(0);
    });
  });
}

process.on('SIGINT', () => {
  handleShutdown('SIGINT');
});

process.on('SIGTERM', () => {
  handleShutdown('SIGTERM');
});
