import { describe, expect, it } from 'vitest';

import {
  closedBars,
  continuousTail,
  halfSpreadPercent,
  mintickOf,
  toMidCandle,
  type QuotedBar,
} from './market-bars';

const quoted = (time: number, bid: number, ask: number): QuotedBar => ({
  time,
  bidOpen: bid,
  bidHigh: bid,
  bidLow: bid,
  bidClose: bid,
  askOpen: ask,
  askHigh: ask,
  askLow: ask,
  askClose: ask,
  volume: 1,
});

describe('market bars', () => {
  it('prices candles at the middle of bid and ask', () => {
    expect(toMidCandle(quoted(0, 99, 101))).toMatchObject({
      open: 100,
      close: 100,
    });
  });

  it('keeps only bars whose period has ended', () => {
    const bars = [{ time: 0 }, { time: 60 }, { time: 120 }];
    expect(closedBars(bars, 60, 150)).toEqual([{ time: 0 }, { time: 60 }]);
    expect(closedBars(bars, 60, 180)).toHaveLength(3);
  });

  it('measures the typical half spread in percent', () => {
    const bars = [
      quoted(0, 99, 101),
      quoted(1, 99.5, 100.5),
      quoted(2, 98, 102),
    ];
    expect(halfSpreadPercent(bars)).toBeCloseTo(1);
    expect(halfSpreadPercent([])).toBe(0);
  });

  it('reads the tick size from the most precise price', () => {
    expect(mintickOf(['1.1', '1.08503', '1.2'])).toBeCloseTo(0.00001);
    expect(mintickOf(['100', '101'])).toBe(1);
  });

  it('keeps the bars after the last hole in coverage', () => {
    const bars = [{ time: 0 }, { time: 10 }, { time: 20 }, { time: 30 }];
    expect(continuousTail(bars, [{ from: 0, to: 40 }])).toHaveLength(4);
    expect(
      continuousTail(bars, [
        { from: 0, to: 10 },
        { from: 20, to: 40 },
      ]),
    ).toEqual([{ time: 20 }, { time: 30 }]);
    expect(continuousTail(bars, [])).toEqual([{ time: 30 }]);
  });
});
