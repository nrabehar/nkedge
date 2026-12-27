import { describe, expect, it } from 'vitest';

import { firstOf, touchOf } from './touch';

const candle = (open: number, high: number, low: number) => ({
  time: new Date('2026-01-02T10:00:00Z'),
  open,
  high,
  low,
});
const levels = { side: 'long', stop: 90, target: 110 } as const;

describe('touched levels', () => {
  it('assumes the stop came first when a candle reaches both', () => {
    expect(touchOf(levels, candle(100, 111, 89), 60_000)).toMatchObject({
      reason: 'stop',
      price: 90,
      at: new Date('2026-01-02T10:01:00Z'),
    });
  });

  it('uses the opening price when the market jumped over the stop', () => {
    expect(touchOf(levels, candle(85, 88, 84), 60_000)?.price).toBe(85);
    expect(
      touchOf(
        { side: 'short', stop: 110, target: 90 },
        candle(115, 116, 112),
        60_000,
      )?.price,
    ).toBe(115);
  });

  it('never gives more than the target', () => {
    expect(touchOf(levels, candle(115, 116, 112), 60_000)).toMatchObject({
      reason: 'target',
      price: 110,
    });
    expect(touchOf(levels, candle(100, 105, 95), 60_000)).toBeUndefined();
  });

  it('keeps what happened first', () => {
    const late = { reason: 'signal', price: 1, at: new Date(2000) } as const;
    const early = { reason: 'stop', price: 2, at: new Date(1000) } as const;
    expect(firstOf([late, undefined, early])).toBe(early);
    expect(firstOf([undefined])).toBeUndefined();
  });
});
