import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, NotFoundError } from '../../domain/errors.js';

export interface ErrorLogger {
  error(obj: Record<string, unknown>, msg?: string): void;
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
};

export function createErrorHandler(logger?: ErrorLogger): ErrorRequestHandler {
  return (err, req, res, _next) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      });
      return;
    }

    logger?.error(
      {
        err,
        method: req.method,
        path: req.originalUrl,
      },
      'Unhandled request error',
    );

    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
    });
  };
}

export const errorHandler: ErrorRequestHandler = createErrorHandler();
