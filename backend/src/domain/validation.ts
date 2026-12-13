import { z } from 'zod';
import { ValidationError } from './errors.js';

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
