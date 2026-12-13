import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, NotFoundError } from '../../domain/errors.js';

export interface ErrorLogger {
  error(obj: Record<string, unknown>, msg?: string): void;
}

function isMalformedJsonError(err: unknown): boolean {
  return err instanceof SyntaxError && 'status' in err && err.status === 400 && 'body' in err;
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

    if (isMalformedJsonError(err)) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Malformed JSON request body',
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
