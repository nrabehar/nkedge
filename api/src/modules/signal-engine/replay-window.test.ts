import { describe, expect, it } from 'vitest';

import type { Replay, ReplayTrade } from './replay';
import { agreesSince, anchorIndex, checkIndex } from './replay-window';

const trade = (entryAt: number, exitAt?: number): ReplayTrade => ({
  side: 'long',
  label: 'L',
  entryAt,
  entryPrice: 10,
  stop: undefined,
  target: undefined,
  exitAt,
  exitPrice: exitAt === undefined ? undefined : 11,
  exitReason: exitAt === undefined ? undefined : 'signal',
  resultPercent: exitAt === undefined ? undefined : 10,
});

const replay = (trades: ReplayTrade[]): Replay => ({
  from: 0,
  lastCloseAt: 1000,
  trades,
  orders: [],
});

describe('replay window', () => {
  it('places the anchor half a window back and checks halfway', () => {
    expect(anchorIndex(10_000, 5000)).toBe(7500);
    expect(anchorIndex(100, 5000)).toBe(0);
    expect(checkIndex(10_000, 7500)).toBe(8750);
  });

  it('agrees when both runs hold the same trades from the check point', () => {
    const reference = replay([trade(100, 200), trade(600, 700), trade(900)]);
    const candidate = replay([trade(550, 580), trade(600, 700), trade(900)]);
    expect(agreesSince(reference, candidate, 590)).toBe(true);
  });

  it('disagrees when a trade spans the check point in only one run', () => {
    const reference = replay([trade(500, 650), trade(900)]);
    const candidate = replay([trade(900)]);
    expect(agreesSince(reference, candidate, 600)).toBe(false);
  });

  it('disagrees when later trades differ', () => {
    const reference = replay([trade(900)]);
    const candidate = replay([trade(901)]);
    expect(agreesSince(reference, candidate, 600)).toBe(false);
  });
});
