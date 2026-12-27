import { expect, it } from 'vitest';

import { withLiveSpans } from './live-bars';

const MINUTE = 60_000;
const bar = {
  time: 0,
  open: 10,
  high: 12,
  low: 9,
  close: 11,
  volume: 5,
};
const span = (from: number, high: number, low: number, close: number) => ({
  from,
  to: from + 30_000,
  high,
  low,
  close,
});

it('finishes the last stored bar with live prices then opens new ones', () => {
  const bars = withLiveSpans(
    [bar],
    [
      span(1 * MINUTE, 99, 1, 50),
      span(3 * MINUTE, 14, 10, 13),
      span(5 * MINUTE, 16, 12, 15),
    ],
    2 * MINUTE,
    5 * MINUTE,
  );
  expect(bars).toHaveLength(2);
  expect(bars[0]).toMatchObject({ high: 14, low: 9, close: 13, volume: 5 });
  expect(bars[1]).toMatchObject({ time: 5 * MINUTE, high: 16, close: 15 });
});
