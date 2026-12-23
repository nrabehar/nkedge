import { describe, expect, it } from 'vitest';

import { planSession } from './session-plan';

const stored = {
  collected: ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1'],
  live: ['T1', 'S1'],
};
const only = (collected: string[]) => ({ collected, live: [] });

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
    expect(planSession(only(['M1', 'M15']), 'H4')?.base).toBe('M15');
  });

  it('gives up when nothing divides the target', () => {
    expect(planSession(only(['M7']), 'H4')).toBeUndefined();
    expect(planSession(only([]), 'H4')).toBeUndefined();
  });

  it('never rebuilds a collected resolution from ticks recorded live', () => {
    expect(planSession(stored, 'M1')).toBeUndefined();
    expect(planSession(stored, 'M5')?.base).toBe('M1');
  });

  it('rebuilds seconds finer than anything collected from the live seconds', () => {
    expect(planSession(stored, 'S5')).toEqual({
      base: 'S1',
      baseMs: 1000,
      targetMs: 5000,
    });
    expect(planSession(stored, 'S1')).toBeUndefined();
  });

  it('leaves calendar months and tick counts out of fixed-step plans', () => {
    expect(planSession(stored, 'MN1')).toBeUndefined();
    expect(planSession(stored, 'T100')).toBeUndefined();
    expect(
      planSession({ collected: ['MN1', 'D1'], live: [] }, 'MN3'),
    ).toBeUndefined();
  });
});
