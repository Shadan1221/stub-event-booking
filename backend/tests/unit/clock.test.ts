import { describe, expect, it } from 'vitest';
import { SystemClock } from '../../src/domain/clock.js';

describe('SystemClock', () => {
  it('returns the current Date within the call window', () => {
    const clock = new SystemClock();
    const beforeMs = Date.now();
    const result = clock.now();
    const afterMs = Date.now();

    expect(result).toBeInstanceOf(Date);
    expect(result.getTime()).toBeGreaterThanOrEqual(beforeMs);
    expect(result.getTime()).toBeLessThanOrEqual(afterMs);
  });
});
