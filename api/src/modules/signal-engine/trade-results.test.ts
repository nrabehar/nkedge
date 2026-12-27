import { describe, expect, it } from 'vitest';

import {
  equityCurve,
  compoundedPercent,
  maxDrawdownPercent,
  profitFactor,
  reachesProfitFactor,
  shareQuantile,
} from './trade-results';

describe('profitFactor', () => {
  it('divides gains by losses', () => {
    expect(profitFactor([2, -1, 1, -1])).toBe(1.5);
  });

  it('is unbounded without losses and zero without gains', () => {
    expect(profitFactor([1, 2])).toBeNull();
    expect(profitFactor([])).toBe(0);
    expect(profitFactor([-1])).toBe(0);
  });

  it('treats an unbounded factor as passing any threshold', () => {
    expect(reachesProfitFactor(null, 5)).toBe(true);
    expect(reachesProfitFactor(1.2, 1.3)).toBe(false);
  });
});

describe('compounding', () => {
  it('compounds percent results', () => {
    expect(compoundedPercent([10, 10])).toBeCloseTo(21);
  });

  it('measures the deepest fall from a peak', () => {
    expect(maxDrawdownPercent([10, -50, 20])).toBeCloseTo(50);
    expect(maxDrawdownPercent([1, 2, 3])).toBe(0);
  });
});

describe('shapes of a record', () => {
  it('finds typical and long values', () => {
    expect(shareQuantile([5, 1, 3], 0.5)).toBe(3);
    expect(shareQuantile([], 0.5)).toBeNull();
  });

  it('keeps the first and last points of a long curve', () => {
    const results = Array.from({ length: 100 }, (_, time) => ({
      time,
      percent: 1,
    }));
    const curve = equityCurve(results, 10);
    expect(curve).toHaveLength(10);
    expect(curve[0]).toEqual({ time: 0, percent: 1 });
    expect(curve.at(-1)?.time).toBe(99);
  });
});
