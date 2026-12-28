import { describe, expect, it } from 'vitest';

import { movementOf } from './movement';

const limits = { calmPercent: 15, livelyPercent: 85 };
const read = (rank: number, ratio: number) =>
  movementOf({ rank, ratio, hourly: 1, usual: 1, days: 60 }, limits);

describe('movementOf', () => {
  it('calls a market unusual only past the chosen limits', () => {
    expect(read(0.1, 0.5)).toBe('calm');
    expect(read(0.3, 0.8)).toBe('quiet');
    expect(read(0.5, 1)).toBe('usual');
    expect(read(0.8, 1.4)).toBe('busy');
    expect(read(0.9, 1.6)).toBe('lively');
    expect(movementOf(null, limits)).toBeNull();
  });
});
