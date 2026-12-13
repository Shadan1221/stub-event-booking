import { z } from 'zod';
import { ValidationError } from './errors.js';

export function uuidParamSchema(label = 'ID') {
  return z.uuid(`Invalid ${label}`);
}

/**
 * Validates strictly integer counts without string coercion, fractional numbers, or zero/negatives.
 */
export function strictPositiveIntSchema(fieldName: string) {
  return z
    .number(`${fieldName} must be a whole number`)
    .int(`${fieldName} must be a whole number`)
    .min(1, `${fieldName} must be at least 1`);
}

export function createPaginationSchema(defaultLimit = 12) {
  return z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(defaultLimit),
  });
}

/**
 * Validates unknown input against a Zod schema and maps failures into domain ValidationError.
 */
export function parseOrThrow<T>(
  schema: z.ZodType<T>,
  input: unknown,
  message = 'Validation failed',
): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ValidationError(message, z.treeifyError(result.error));
  }
  return result.data;
}
