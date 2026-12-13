import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { Logger } from 'pino';

export function createRequestLogger(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const startMs = Date.now();
    const requestId = randomUUID();
    res.setHeader('x-request-id', requestId);

    res.on('finish', () => {
      logger.info(
        {
          requestId,
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          durationMs: Date.now() - startMs,
        },
        'http_request',
      );
    });

    next();
  };
}
