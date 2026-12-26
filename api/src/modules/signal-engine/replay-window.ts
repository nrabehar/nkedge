import { nearly, sameOptional } from './numbers';
import type { Replay, ReplayOrder, ReplayTrade } from './replay';

const sameTrade = (a: ReplayTrade, b: ReplayTrade): boolean =>
  a.side === b.side &&
  a.label === b.label &&
  a.entryAt === b.entryAt &&
  a.exitAt === b.exitAt &&
  nearly(a.entryPrice, b.entryPrice) &&
  sameOptional(a.exitPrice, b.exitPrice) &&
  sameOptional(a.stop, b.stop) &&
  sameOptional(a.target, b.target);

const sameOrder = (a: ReplayOrder, b: ReplayOrder): boolean =>
  a.side === b.side &&
  a.label === b.label &&
  a.signaledAt === b.signaledAt &&
  nearly(a.price, b.price) &&
  sameOptional(a.stop, b.stop) &&
  sameOptional(a.target, b.target);

const sameList = <Item>(
  a: readonly Item[],
  b: readonly Item[],
  equal: (left: Item, right: Item) => boolean,
): boolean =>
  a.length === b.length &&
  a.every((item, index) => {
    const other = b[index];
    return other !== undefined && equal(item, other);
  });

const byEntry = (a: ReplayTrade, b: ReplayTrade): number =>
  a.entryAt - b.entryAt ||
  a.label.localeCompare(b.label) ||
  a.side.localeCompare(b.side);

export const aliveSince = (trade: ReplayTrade, since: number): boolean =>
  trade.exitAt === undefined || trade.exitAt >= since;

const tradesAlive = (replay: Replay, since: number): ReplayTrade[] =>
  replay.trades.filter((trade) => aliveSince(trade, since)).toSorted(byEntry);

export const agreesSince = (
  reference: Replay,
  candidate: Replay,
  since: number,
): boolean =>
  reference.lastCloseAt === candidate.lastCloseAt &&
  sameList(
    tradesAlive(reference, since),
    tradesAlive(candidate, since),
    sameTrade,
  ) &&
  sameList(reference.orders, candidate.orders, sameOrder);

export const anchorIndex = (barCount: number, replayBars: number): number =>
  Math.max(0, barCount - Math.floor(replayBars / 2));

export const checkIndex = (barCount: number, anchor: number): number =>
  anchor + Math.floor((barCount - anchor) / 2);
