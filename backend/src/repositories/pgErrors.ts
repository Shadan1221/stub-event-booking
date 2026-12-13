/**
 * Detects PostgreSQL unique constraint violations (SQLSTATE 23505) across direct or wrapped errors.
 */
export function isPgUniqueViolation(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) {
    return false;
  }
  const pgErr = err as { code?: unknown; cause?: { code?: unknown } };
  return pgErr.code === '23505' || pgErr.cause?.code === '23505';
}
