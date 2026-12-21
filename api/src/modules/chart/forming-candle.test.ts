import { describe, expect, it } from 'vitest';

import type { ChartCandle } from './chart.types';
import { formingBucket, formingCandle, needsForming } from './forming-candle';

const minute = (
  time: number,
  o: number,
  h: number,
  l: number,
  c: number,
): ChartCandle => ({ time, open: o, high: h, low: l, close: c, volume: 10 });

describe('formingBucket', () => {
  it('aligns the current time on the resolution', () => {
    const now = Date.parse('2026-12-21T07:48:30Z');
    expect(formingBucket(900_000, now)).toBe(
      Date.parse('2026-12-21T07:45:00Z'),
    );
    expect(formingBucket(14_400_000, now)).toBe(
      Date.parse('2026-12-21T04:00:00Z'),
    );
  });

  it('leaves one minute and daily-or-longer resolutions alone', () => {
    const now = Date.parse('2026-12-21T07:48:30Z');
    expect(formingBucket(60_000, now)).toBeUndefined();
    expect(formingBucket(86_400_000, now)).toBeUndefined();
  });
});

describe('formingCandle', () => {
  it('builds the open bar from the finer candles of its bucket', () => {
    const bucket = Date.parse('2026-12-21T07:45:00Z');
    const bar = formingCandle(
      [
        minute(bucket, 10, 12, 9, 11),
        minute(bucket + 60_000, 11, 15, 10, 14),
        minute(bucket + 120_000, 14, 14, 8, 9),
      ],
      bucket,
    );
    expect(bar).toEqual({
      time: bucket,
      open: 10,
      high: 15,
      low: 8,
      close: 9,
      volume: 30,
    });
  });

  it('has nothing to show before the first finer candle exists', () => {
    expect(formingCandle([], 0)).toBeUndefined();
  });
});

describe('needsForming', () => {
  const bucket = 1000;

  it('adds the bar when the stored series stops before the bucket', () => {
    expect(needsForming(bucket, 100, undefined)).toBe(true);
  });

  it('adds the bar when a poll starts exactly at the bucket and nothing is stored there', () => {
    expect(needsForming(bucket, undefined, bucket)).toBe(true);
  });

  it('does not duplicate a bar that is already stored', () => {
    expect(needsForming(bucket, bucket, bucket)).toBe(false);
  });

  it('does nothing for a window that starts after the bucket or has no bucket', () => {
    expect(needsForming(bucket, undefined, bucket + 1)).toBe(false);
    expect(needsForming(undefined, 100, undefined)).toBe(false);
  });
});
