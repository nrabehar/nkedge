import { describe, expect, it } from 'vitest';

import { execute, seriesOf, values } from './helpers';

const HEADER = 'indicator "T"\n';

const last = (
  source: string,
  closes: readonly number[],
  index = 0,
): number | null => {
  const found = values(
    seriesOf(execute(HEADER + source, closes).outputs, index),
  );
  return found[found.length - 1] ?? null;
};

const RAMP = [1, 2, 3, 4, 5];

describe('moving averages and statistics', () => {
  it('weights a window like the Arnaud Legoux average', () => {
    expect(last('show alma(close, 3)', [1, 2, 3])).toBeCloseTo(2, 6);
  });

  it('weights four values symmetrically', () => {
    expect(last('show swma(close)', [1, 2, 3, 4])).toBeCloseTo(2.5, 9);
  });

  it('keeps a constant series constant', () => {
    expect(last('show dema(close, 3)', [5, 5, 5, 5])).toBeCloseTo(5, 9);
    expect(last('show tema(close, 3)', [5, 5, 5, 5])).toBeCloseTo(5, 9);
  });

  it('measures spread over a window', () => {
    expect(last('show variance(close, 5)', RAMP)).toBeCloseTo(2, 9);
    expect(last('show meanDeviation(close, 5)', RAMP)).toBeCloseTo(1.2, 9);
  });

  it('finds the median, the mode and percentiles of a window', () => {
    expect(last('show windowMedian(close, 3)', [5, 1, 3])).toBe(3);
    expect(last('show windowMode(close, 5)', [1, 2, 2, 3, 2])).toBe(2);
    expect(last('show percentile(close, 5, 50)', RAMP)).toBe(3);
    expect(last('show percentile(close, 5, 25)', RAMP)).toBe(2);
    expect(last('show percentRank(close, 4)', RAMP)).toBe(100);
  });

  it('correlates two series', () => {
    expect(last('show correlation(close, close * 2 + 1, 5)', RAMP)).toBeCloseTo(
      1,
      9,
    );
    expect(last('show correlation(close, -close, 5)', RAMP)).toBeCloseTo(-1, 9);
  });
});

describe('oscillators and channels', () => {
  it('reads momentum oscillators on a steady climb', () => {
    expect(last('show cmo(close, 3)', RAMP)).toBe(100);
    expect(last('show tsi(close, 2, 2)', [1, 2, 3, 4, 5, 6, 7, 8])).toBeCloseTo(
      100,
      6,
    );
  });

  it('places the close inside the recent range', () => {
    expect(last('show wpr(3)', [1, 2, 3])).toBeCloseTo(-25, 9);
    expect(last('show cog(close, 3)', [1, 2, 3])).toBeCloseTo(-10 / 6, 5);
  });

  it('reports a one-sided trend with the directional index', () => {
    const source =
      'let (plus, minus, strength) = dmi(3)\nshow plus\nshow minus\nshow strength';
    expect(last(source, [1, 2, 3, 4, 5, 6, 7, 8], 0)).toBeGreaterThan(40);
    expect(last(source, [1, 2, 3, 4, 5, 6, 7, 8], 1)).toBe(0);
    expect(last(source, [1, 2, 3, 4, 5, 6, 7, 8], 2)).toBeCloseTo(100, 6);
  });

  it('draws channels around the price', () => {
    const channel =
      'let (top, middle, bottom) = donchian(3)\nshow top\nshow middle\nshow bottom';
    expect(last(channel, [1, 2, 3], 0)).toBe(4);
    expect(last(channel, [1, 2, 3], 1)).toBe(2);
    expect(last(channel, [1, 2, 3], 2)).toBe(0);
    const keltner =
      'let (middle, upper, lower) = keltner(close, 3, 2)\nshow upper - middle\nshow middle - lower';
    expect(last(keltner, RAMP, 0)).toBeGreaterThan(0);
    expect(last(keltner, RAMP, 0)).toBeCloseTo(last(keltner, RAMP, 1) ?? 0, 9);
    expect(last('show bollingerWidth(close, 5, 2)', RAMP)).toBeGreaterThan(0);
  });

  it('computes the ichimoku lines', () => {
    const source =
      'let (conversion, base, a, b) = ichimoku(2, 3, 4)\nshow conversion\nshow b';
    expect(last(source, [1, 2, 3, 4, 5], 0)).toBe(4.5);
    expect(last(source, [1, 2, 3, 4, 5], 1)).toBe(3.5);
  });

  it('accumulates volume based flows', () => {
    expect(last('show cmf(3)', RAMP)).toBeCloseTo(0, 9);
    expect(last('show accDist()', RAMP)).toBeCloseTo(0, 9);
    expect(
      values(seriesOf(execute(`${HEADER}show pvt()`, [1, 2, 4]).outputs, 0)),
    ).toEqual([0, 101, 203]);
    expect(last('show consecutive(close > 2)', RAMP)).toBe(3);
  });
});

describe('math, text and color', () => {
  it('adds the missing math', () => {
    expect(last('show atan2(1, 1)', [0])).toBeCloseTo(Math.PI / 4, 5);
    expect(last('show trunc(-2.7)', [0])).toBe(-2);
    expect(last('show hypot(3, 4)', [0])).toBe(5);
    expect(last('show lerp(10, 20, 0.25)', [0])).toBe(12.5);
    expect(last('show degrees(pi)', [0])).toBeCloseTo(180, 9);
  });

  it('gives the same random numbers for the same seed', () => {
    const first = values(
      seriesOf(execute(`${HEADER}show random(7)`, [1, 2, 3]).outputs, 0),
    );
    const second = values(
      seriesOf(execute(`${HEADER}show random(7)`, [1, 2, 3]).outputs, 0),
    );
    expect(first).toEqual(second);
    expect(first.every((item) => item !== null && item >= 0 && item < 1)).toBe(
      true,
    );
    expect(new Set(first).size).toBe(3);
  });

  it('cuts, joins and pads text', () => {
    expect(last('show size(split("a,b,c", ","))', [0])).toBe(3);
    expect(last('show len(join(split("a,b,c", ","), "-"))', [0])).toBe(5);
    expect(last('show len(repeat("ab", 3))', [0])).toBe(6);
    expect(last('show parseNumber(padLeft("7", 3, "0"))', [0])).toBe(7);
    expect(last('show position("hello", "ll")', [0])).toBe(2);
  });

  it('builds and shades colors', () => {
    expect(last('show redOf(hsl(0, 1, 0.5))', [0])).toBe(255);
    expect(last('show greenOf(hsl(0, 1, 0.5))', [0])).toBe(0);
    expect(last('show blueOf(hsl(240, 1, 0.5))', [0])).toBe(255);
    expect(last('show redOf(lighten(black, 0.5))', [0])).toBe(128);
    expect(last('show redOf(darken(white, 0.5))', [0])).toBe(128);
    expect(last('show redOf(blend(black, white, 1))', [0])).toBe(255);
  });
});

describe('calendar', () => {
  const stamp = 'timestamp(2026, 1, 5, 14, 30, 0, "UTC")';

  it('builds a time from a date and reads it back', () => {
    expect(last(`show ${stamp}`, [0])).toBe(Date.UTC(2026, 0, 5, 14, 30));
    expect(last(`show year(${stamp})`, [0])).toBe(2026);
    expect(last(`show dayOfWeek(${stamp})`, [0])).toBe(1);
    expect(last(`show weekOfYear(${stamp})`, [0])).toBe(2);
    expect(last(`show dayOfYear(${stamp})`, [0])).toBe(5);
  });

  it('reads a time in the zone asked for', () => {
    expect(last(`show hour(${stamp}, "America/New_York")`, [0])).toBe(9);
    expect(last(`show hour(${stamp}, "UTC+5:30")`, [0])).toBe(20);
    expect(
      last('show timestamp(2026, 7, 6, 9, 30, 0, "America/New_York")', [0]),
    ).toBe(Date.UTC(2026, 6, 6, 13, 30));
  });

  it('reads the bar time in the symbol zone by default', () => {
    const result = execute(`${HEADER}show hour()`, [1], {
      symbol: { timezone: 'Asia/Tokyo' },
    });
    expect(values(seriesOf(result.outputs, 0))).toEqual([9]);
  });

  it('formats a time', () => {
    expect(
      last(
        `show if formatTime(${stamp}, "yyyy-MM-dd HH:mm", "UTC") == "2026-01-05 14:30" { 1 } else { 0 }`,
        [0],
      ),
    ).toBe(1);
    expect(
      last(
        `show if formatTime(${stamp}, "ddd MMM", "UTC") == "Mon Jan" { 1 } else { 0 }`,
        [0],
      ),
    ).toBe(1);
  });
});
