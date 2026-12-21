import { describe, expect, it } from 'vitest';

import { planSession } from './session-plan';

const stored = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1'];

describe('planSession', () => {
  it('rebuilds resolutions above one hour from the coarsest hourly-or-finer one', () => {
    expect(planSession(stored, 'H4')).toEqual({
      base: 'H1',
      baseMs: 3_600_000,
      targetMs: 14_400_000,
    });
    expect(planSession(stored, 'D1')?.base).toBe('H1');
    expect(planSession(stored, 'W1')?.base).toBe('H1');
  });

  it('also rebuilds the intraday resolutions from the next finer one', () => {
    expect(planSession(stored, 'H1')?.base).toBe('M30');
    expect(planSession(stored, 'M15')?.base).toBe('M5');
    expect(planSession(stored, 'M5')?.base).toBe('M1');
  });

  it('keeps the finest stored resolution as stored', () => {
    expect(planSession(stored, 'M1')).toBeUndefined();
  });

  it('falls back on a finer base when hours are not collected', () => {
    expect(planSession(['M1', 'M15'], 'H4')?.base).toBe('M15');
  });

  it('gives up when nothing divides the target', () => {
    expect(planSession(['M7'], 'H4')).toBeUndefined();
    expect(planSession([], 'H4')).toBeUndefined();
  });
});
