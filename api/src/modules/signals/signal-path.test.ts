import { describe, expect, it } from 'vitest';

import { signalPath } from './signal-path';

const bars = [
  { time: 1, high: 102, low: 99, close: 101 },
  { time: 2, high: 105, low: 96, close: 104 },
];

describe('signalPath', () => {
  it('measures how far the price went for and against the trade', () => {
    expect(signalPath('long', 100, bars)).toMatchObject({
      bestPercent: 5,
      worstPercent: -4,
    });
    expect(signalPath('short', 100, bars)).toMatchObject({
      bestPercent: 4,
      worstPercent: -5,
    });
  });

  it('keeps the last price of a long path', () => {
    const long = Array.from({ length: 500 }, (_, time) => ({
      time,
      high: 101,
      low: 99,
      close: 100,
    }));
    const path = signalPath('long', 100, long);
    expect(path?.prices.length).toBeLessThanOrEqual(81);
    expect(path?.prices.at(-1)?.time).toBe(499);
  });

  it('has nothing to say without prices', () => {
    expect(signalPath('long', 100, [])).toBeNull();
  });
});
