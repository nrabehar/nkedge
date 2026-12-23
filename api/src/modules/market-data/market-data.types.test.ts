import { describe, expect, it } from 'vitest';

import {
  isCalendarResolution,
  resolutionSchema,
  resolutionSeconds,
  tickCount,
} from './market-data.types';

describe('resolution vocabulary', () => {
  it('accepts tick counts and calendar months next to fixed steps', () => {
    for (const code of [
      'T1',
      'T250',
      'S1',
      'M3',
      'H12',
      'D1',
      'W1',
      'MN1',
      'MN3',
    ]) {
      expect(resolutionSchema.safeParse(code).success).toBe(true);
    }
    for (const code of ['T0', 'MN0', 'X1', 'MN', '1M']) {
      expect(resolutionSchema.safeParse(code).success).toBe(false);
    }
  });

  it('gives ticks no fixed step and months the longest one', () => {
    expect(resolutionSeconds('T100')).toBeUndefined();
    expect(resolutionSeconds('MN1')).toBe(31 * 86_400);
    expect(resolutionSeconds('M1')).toBe(60);
  });

  it('tells tick counts and calendar months apart from minutes', () => {
    expect(tickCount('T100')).toBe(100);
    expect(tickCount('M100')).toBeUndefined();
    expect(isCalendarResolution('MN3')).toBe(true);
    expect(isCalendarResolution('M3')).toBe(false);
  });
});
