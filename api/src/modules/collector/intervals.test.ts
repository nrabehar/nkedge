import { describe, expect, it } from 'vitest';

import { mergeIntervals, splitInterval, subtractIntervals } from './intervals';

describe('mergeIntervals', () => {
  it('merges overlapping and touching intervals and drops empty ones', () => {
    expect(
      mergeIntervals([
        { from: 10, to: 20 },
        { from: 0, to: 5 },
        { from: 20, to: 30 },
        { from: 5, to: 5 },
        { from: 3, to: 8 },
      ]),
    ).toEqual([
      { from: 0, to: 8 },
      { from: 10, to: 30 },
    ]);
  });
});

describe('subtractIntervals', () => {
  const range = { from: 0, to: 100 };

  it('returns the whole range when nothing is covered', () => {
    expect(subtractIntervals(range, [])).toEqual([range]);
  });

  it('returns the holes between covered intervals', () => {
    expect(
      subtractIntervals(range, [
        { from: 10, to: 20 },
        { from: 50, to: 60 },
      ]),
    ).toEqual([
      { from: 0, to: 10 },
      { from: 20, to: 50 },
      { from: 60, to: 100 },
    ]);
  });

  it('ignores coverage outside the range and returns nothing when fully covered', () => {
    expect(subtractIntervals(range, [{ from: -50, to: 150 }])).toEqual([]);
    expect(subtractIntervals(range, [{ from: 200, to: 300 }])).toEqual([range]);
  });

  it('handles unsorted overlapping coverage', () => {
    expect(
      subtractIntervals(range, [
        { from: 40, to: 70 },
        { from: 0, to: 45 },
      ]),
    ).toEqual([{ from: 70, to: 100 }]);
  });
});

describe('splitInterval', () => {
  it('cuts an interval into chunks of at most the given size', () => {
    expect(splitInterval({ from: 0, to: 25 }, 10)).toEqual([
      { from: 0, to: 10 },
      { from: 10, to: 20 },
      { from: 20, to: 25 },
    ]);
  });

  it('keeps an interval that already fits', () => {
    expect(splitInterval({ from: 5, to: 8 }, 10)).toEqual([{ from: 5, to: 8 }]);
  });
});
