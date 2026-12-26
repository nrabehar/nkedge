import { describe, expect, it } from 'vitest';

import { eligibleResolutions, isEligibleResolution } from './eligibility';

describe('eligibility', () => {
  it('trades minute and hour bars only', () => {
    expect(isEligibleResolution('M5')).toBe(true);
    expect(isEligibleResolution('H1')).toBe(true);
    expect(isEligibleResolution('D1')).toBe(false);
    expect(isEligibleResolution('T1')).toBe(false);
    expect(isEligibleResolution('nope')).toBe(false);
  });

  it('keeps wanted resolutions that are collected', () => {
    expect(eligibleResolutions(['M1', 'M5', 'D1'], ['M5', 'D1'])).toEqual([
      'M5',
    ]);
  });
});
