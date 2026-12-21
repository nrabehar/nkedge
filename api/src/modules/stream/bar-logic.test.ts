import { describe, expect, it } from 'vitest';

import { applyPrice, bucketOf, quotePrice, type LiveBar } from './bar-logic';

const MIN = 60_000;
const frame = { stepMs: 15 * MIN, offsetMs: 0 };
const at = (hh: number, mm: number, ss = 0) =>
  Date.UTC(2026, 11, 21, hh, mm, ss);

describe('bucketOf', () => {
  it('aligns on the step', () => {
    expect(bucketOf(at(8, 7, 30), frame)).toBe(at(8, 0));
    expect(bucketOf(at(8, 15), frame)).toBe(at(8, 15));
  });

  it('honours an offset for frames that are not aligned on the epoch', () => {
    const week = { stepMs: 7 * 86_400_000, offsetMs: 4 * 86_400_000 };
    const monday = Date.UTC(2026, 11, 14);
    expect(bucketOf(monday + 3 * 86_400_000, week)).toBe(monday);
    expect(bucketOf(monday + 7 * 86_400_000, week)).toBe(
      monday + 7 * 86_400_000,
    );
  });
});

describe('applyPrice', () => {
  it('opens a bar on the first price', () => {
    expect(applyPrice(undefined, at(8, 1), 10, frame)).toEqual({
      time: at(8, 0),
      open: 10,
      high: 10,
      low: 10,
      close: 10,
      volume: 1,
    });
  });

  it('extends the bar of the same bucket', () => {
    let bar: LiveBar | undefined = applyPrice(undefined, at(8, 1), 10, frame);
    bar = applyPrice(bar, at(8, 5), 12, frame);
    bar = applyPrice(bar, at(8, 9), 9, frame);
    bar = applyPrice(bar, at(8, 14, 59), 11, frame);
    expect(bar).toEqual({
      time: at(8, 0),
      open: 10,
      high: 12,
      low: 9,
      close: 11,
      volume: 4,
    });
  });

  it('opens the next bar when the bucket changes', () => {
    const first = applyPrice(undefined, at(8, 1), 10, frame);
    expect(applyPrice(first, at(8, 15), 13, frame)).toEqual({
      time: at(8, 15),
      open: 13,
      high: 13,
      low: 13,
      close: 13,
      volume: 1,
    });
  });

  it('ignores a price older than the current bar', () => {
    const bar = applyPrice(undefined, at(8, 16), 10, frame);
    expect(applyPrice(bar, at(8, 14), 99, frame)).toBe(bar);
  });

  it('continues a bar seeded from stored candles', () => {
    const seeded: LiveBar = {
      time: at(8, 0),
      open: 5,
      high: 8,
      low: 4,
      close: 6,
      volume: 120,
    };
    expect(applyPrice(seeded, at(8, 3), 9, frame)).toEqual({
      ...seeded,
      high: 9,
      close: 9,
      volume: 121,
    });
  });
});

describe('quotePrice', () => {
  const quote = { bid: 10, ask: 11 };
  it('picks the requested side', () => {
    expect(quotePrice(quote, 'bid')).toBe(10);
    expect(quotePrice(quote, 'ask')).toBe(11);
    expect(quotePrice(quote, 'mid')).toBe(10.5);
  });
});
