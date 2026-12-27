import { describe, expect, it } from 'vitest';

import { historyReady } from './history-ready';

const DAY = 86_400_000;
const NOW = 1000 * DAY;
const frame = (ranges: { from: number; to: number }[], addedAt = NOW) => ({
  resolution: 'M15',
  since: 0,
  addedAt,
  ranges,
});
const ready = (item: ReturnType<typeof frame>) =>
  historyReady(['M15'], [item], NOW - 100 * DAY, NOW);

describe('historyReady', () => {
  it('waits while part of the history is still loading', () => {
    expect(ready(frame([{ from: NOW - 40 * DAY, to: NOW }]))).toBe(false);
    expect(
      ready(
        frame([
          { from: NOW - 100 * DAY, to: NOW - 60 * DAY },
          { from: NOW - 20 * DAY, to: NOW },
        ]),
      ),
    ).toBe(false);
    expect(ready(frame([{ from: 0, to: NOW }]))).toBe(true);
  });

  it('counts overlapping ranges once', () => {
    const half = { from: NOW - 50 * DAY, to: NOW };
    expect(ready(frame([half, half]))).toBe(false);
  });

  it('needs every frame, and stops waiting after a few days', () => {
    const full = frame([{ from: 0, to: NOW }]);
    expect(historyReady(['M15', 'H1'], [full], 0, NOW)).toBe(false);
    expect(ready(frame([], NOW - 4 * DAY))).toBe(true);
  });
});
