import { expect, it } from 'vitest';

import { withLiveSpans } from './live-bars';
import { closedEnd } from './stored-prices.service';

const MINUTE = 60_000;
const bar = {
  time: 0,
  open: 10,
  high: 12,
  low: 9,
  close: 11,
  volume: 5,
};
const span = (
  from: number,
  high: number,
  low: number,
  close: number,
  open = low,
) => ({
  from,
  to: from + 30_000,
  open,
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
  expect(bars[1]).toMatchObject({
    time: 5 * MINUTE,
    open: 12,
    high: 16,
    close: 15,
  });
});

it('keeps the minute that was running while prices were collected', () => {
  const collectedAt = 2 * MINUTE + 17_000;
  const end = closedEnd(collectedAt - MINUTE, MINUTE);
  const bars = withLiveSpans(
    [{ ...bar, time: MINUTE }],
    [span(2 * MINUTE, 14, 10, 13)],
    end,
    MINUTE,
  );
  expect(end).toBe(2 * MINUTE);
  expect(bars.map((item) => item.time)).toEqual([MINUTE, 2 * MINUTE]);
});
