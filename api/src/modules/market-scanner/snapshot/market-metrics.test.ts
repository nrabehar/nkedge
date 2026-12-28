import { describe, expect, it } from 'vitest';

import { metricsOf, type MetricsInput } from './market-metrics';
import { DAY_MS, HOUR_MS, tradingDays, type PriceBar } from './price-bar';

const NOW = Date.UTC(2026, 5, 10);

const series = (
  count: number,
  stepMs: number,
  closeAt: (index: number) => number,
  width = 0.01,
): PriceBar[] =>
  Array.from({ length: count }, (_, index) => {
    const close = closeAt(index);
    return {
      time: NOW - (count - index) * stepMs,
      open: close,
      high: close * (1 + width / 2),
      low: close * (1 - width / 2),
      close,
    };
  });

const input = (patch: Partial<MetricsInput> = {}): MetricsInput => ({
  price: 110,
  asOf: NOW,
  fine: { bars: series(40, 300_000, () => 109), stepMs: 300_000 },
  hours: { bars: series(1500, HOUR_MS, () => 100), stepMs: HOUR_MS },
  days: { bars: series(450, DAY_MS, () => 100), stepMs: DAY_MS },
  usualDays: 60,
  ...patch,
});

describe('metricsOf', () => {
  it('compares the last price with the close one period earlier', () => {
    const { changes } = metricsOf(input());
    expect(changes.hour).toBeCloseTo(110 / 109 - 1, 5);
    expect(changes.week).toBeCloseTo(0.1, 5);
    expect(changes.year).toBeCloseTo(0.1, 5);
  });

  it('leaves out a period that history does not reach', () => {
    const days = { bars: series(120, DAY_MS, () => 100), stepMs: DAY_MS };
    const result = metricsOf(input({ days }));
    expect(result.changes.year).toBeNull();
    expect(result.sparks.year).toEqual([]);
    expect(result.averages['200']).toBeNull();
    expect(result.averages['50']?.distance).toBeCloseTo(0.1, 5);
  });

  it('ends the small line on the last price and keeps it short', () => {
    const { month } = metricsOf(input()).sparks;
    expect(month).toHaveLength(40);
    expect(month.at(-1)).toBe(110);
  });

  it('calls a market lively when its hours are wider than usual', () => {
    const bars = series(1500, HOUR_MS, () => 100).map((bar, index) =>
      index >= 1476 ? { ...bar, high: 103, low: 97 } : bar,
    );
    const { volatility } = metricsOf(
      input({ hours: { bars, stepMs: HOUR_MS } }),
    );
    expect(volatility?.rank).toBe(1);
    expect(volatility?.ratio).toBeCloseTo(6, 1);
  });

  it('counts days in a row and spots a new 20 day high', () => {
    const bars = series(450, DAY_MS, (index) =>
      index < 445 ? 100 : index - 344,
    );
    const result = metricsOf(input({ days: { bars, stepMs: DAY_MS } }));
    expect(result.streak).toBe(5);
    expect(result.breakout).toBe('up');
  });
});

describe('tradingDays', () => {
  const bar = (time: number, high: number): PriceBar => ({
    time,
    open: 1,
    high,
    low: 1,
    close: 1,
  });

  it('folds the short Sunday session into Monday', () => {
    const sunday = Date.UTC(2026, 5, 7);
    expect(tradingDays([bar(sunday, 9), bar(sunday + DAY_MS, 5)])).toEqual([
      bar(sunday + DAY_MS, 9),
    ]);
  });

  it('keeps every day of a market that trades on Saturday', () => {
    const saturday = Date.UTC(2026, 5, 6);
    expect(
      tradingDays([bar(saturday, 2), bar(saturday + DAY_MS, 3)]),
    ).toHaveLength(2);
  });
});
