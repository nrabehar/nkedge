import { describe, expect, it } from 'vitest';

import {
  foldIndex,
  isProven,
  qualify,
  type TimedResult,
} from './qualification';
import { DEFAULT_SIGNAL_SETTINGS } from './signal-settings';

const window = { from: 0, to: 400, bars: 400 };

const steady = (count: number, win: number, loss: number): TimedResult[] =>
  Array.from({ length: count }, (_, index) => ({
    time: Math.floor((index * 400) / count),
    percent: index % 3 === 2 ? -loss : win,
  }));

describe('foldIndex', () => {
  it('splits the window into equal time slices', () => {
    expect(foldIndex(0, 0, 400, 4)).toBe(0);
    expect(foldIndex(99, 0, 400, 4)).toBe(0);
    expect(foldIndex(100, 0, 400, 4)).toBe(1);
    expect(foldIndex(400, 0, 400, 4)).toBe(3);
  });
});

describe('qualify', () => {
  it('passes a steady edge', () => {
    const result = qualify(
      steady(60, 0.5, 0.5),
      window,
      DEFAULT_SIGNAL_SETTINGS,
      1,
    );
    expect(result.reasons).toEqual([]);
    expect(result.trades).toBe(60);
    expect(result.profitableFoldShare).toBe(1);
  });

  it('names every failed gate', () => {
    const result = qualify(
      steady(10, 0.1, 5),
      window,
      DEFAULT_SIGNAL_SETTINGS,
      1,
    );
    expect(result.reasons).toEqual([
      'too_few_trades',
      'low_profit_factor',
      'unstable_folds',
    ]);
  });

  it('rejects an edge that only worked in one period', () => {
    const lucky: TimedResult[] = [
      ...Array.from({ length: 40 }, (_, index) => ({
        time: index,
        percent: 2,
      })),
      ...Array.from({ length: 30 }, (_, index) => ({
        time: 150 + index * 8,
        percent: index % 2 === 0 ? -0.2 : 0.1,
      })),
    ];
    const result = qualify(lucky, window, DEFAULT_SIGNAL_SETTINGS, 1);
    expect(result.reasons).toContain('unstable_folds');
  });

  it('rejects a deep drawdown', () => {
    const results = [
      ...steady(40, 1, 0.5),
      ...Array.from({ length: 5 }, () => ({ time: 399, percent: -10 })),
    ];
    expect(
      qualify(results, window, DEFAULT_SIGNAL_SETTINGS, 1).reasons,
    ).toContain('deep_drawdown');
  });

  it('asks for more certainty when many markets were tested', () => {
    const results = steady(60, 0.5, 0.6);
    const alone = qualify(results, window, DEFAULT_SIGNAL_SETTINGS, 1);
    const among = qualify(results, window, DEFAULT_SIGNAL_SETTINGS, 400);
    expect(alone.reasons).toEqual([]);
    expect(among.reasons).toEqual([]);
    expect(isProven(alone)).toBe(true);
    expect(isProven(among)).toBe(false);
  });
});
