import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import type { Candle } from '../runtime/value';
import {
  gridSize,
  MAX_COMBINATIONS,
  optimize,
  OPTIMIZE_METRICS,
  OptimizeError,
} from './optimize';

const SOURCE = [
  'strategy("S", overlay=True, size=10)',
  '',
  'length: int = input(5, min=2, max=50)',
  'average = sma(close, length)',
  '',
  'enter long when crossover(close, average) as "Buy"',
  'exit long when crossunder(close, average) as "Sell"',
  '',
].join('\n');

const candles: Candle[] = Array.from({ length: 240 }, (_, index) => {
  const close = 100 + Math.sin(index / 6) * 8 + index * 0.03;
  return {
    time: 1_767_571_200_000 + index * 3_600_000,
    open: close - 0.2,
    high: close + 1,
    low: close - 1,
    close,
    volume: 10,
  };
});

const market = { candles, params: {}, symbol: {}, frames: {} };

const fail = (action: () => unknown): OptimizeError => {
  try {
    action();
  } catch (thrown) {
    if (thrown instanceof OptimizeError) return thrown;
  }
  throw new Error('expected an OptimizeError');
};

describe('optimize', () => {
  it('counts the combinations of a grid', () => {
    expect(gridSize({})).toBe(1);
    expect(gridSize({ a: [1, 2, 3], b: [true, false] })).toBe(6);
  });

  it('reports progress once per combination', () => {
    const seen: number[] = [];
    const result = optimize(
      analyze(SOURCE),
      market,
      {},
      { length: [3, 5, 8] },
      'netProfit',
      5,
      0,
      (done, total) => {
        expect(total).toBe(3);
        seen.push(done);
      },
    );
    expect(seen).toEqual([1, 2, 3]);
    expect(result.results).toHaveLength(3);
    expect(result.validationBars).toBe(0);
  });

  it('rejects an unknown metric, a bad split and a huge grid', () => {
    const analysis = analyze(SOURCE);
    expect(
      fail(() => optimize(analysis, market, {}, {}, 'nope', 5, 0)).code,
    ).toBe('unknown-metric');
    expect(
      fail(() => optimize(analysis, market, {}, {}, 'netProfit', 5, 1)).code,
    ).toBe('bad-request');
    const wide = {
      a: Array.from({ length: MAX_COMBINATIONS + 1 }, (_, i) => i),
    };
    expect(
      fail(() => optimize(analysis, market, {}, wide, 'netProfit', 5, 0)).code,
    ).toBe('too-many-combinations');
  });

  it('knows its metrics', () => {
    expect(OPTIMIZE_METRICS).toContain('sharpe');
    expect(OPTIMIZE_METRICS).toContain('maxDrawdownPercent');
  });
});
