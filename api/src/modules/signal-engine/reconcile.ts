import { nearly, sameOptional } from './numbers';
import type { Replay, ReplayOrder, ReplayTrade, SignalSide } from './replay';
import { aliveSince } from './replay-window';
import type { SignalState } from './signal-states';

export interface SignalFacts {
  state: SignalState;
  orderPrice: number | undefined;
  entryAt: number | undefined;
  entryPrice: number | undefined;
  stop: number | undefined;
  target: number | undefined;
  exitAt: number | undefined;
  exitPrice: number | undefined;
  exitReason: string | undefined;
  resultPercent: number | undefined;
}

export interface StoredSignal extends SignalFacts {
  id: string;
  side: SignalSide;
  label: string;
  signaledAt: number;
}

export interface NewSignal extends SignalFacts {
  side: SignalSide;
  label: string;
  signaledAt: number;
  late: boolean;
}

export type SignalChange =
  | { kind: 'create'; signal: NewSignal }
  | { kind: 'update'; id: string; facts: SignalFacts; revised: boolean };

export interface ReconcileScope {
  trustedFrom: number;
  publishFrom: number;
}

const levelOf = (
  trade: ReplayTrade,
  replayed: number | undefined,
  stored: number | undefined,
): number | undefined =>
  trade.exitAt === undefined ? replayed : (replayed ?? stored);

const tradeFacts = (trade: ReplayTrade, known?: SignalFacts): SignalFacts => ({
  state: trade.exitAt === undefined ? 'open' : 'closed',
  orderPrice: known?.orderPrice,
  entryAt: trade.entryAt,
  entryPrice: trade.entryPrice,
  stop: levelOf(trade, trade.stop, known?.stop),
  target: levelOf(trade, trade.target, known?.target),
  exitAt: trade.exitAt,
  exitPrice: trade.exitPrice,
  exitReason: trade.exitReason,
  resultPercent: trade.resultPercent,
});

const orderFacts = (order: ReplayOrder): SignalFacts => ({
  state: 'pending',
  orderPrice: order.price,
  entryAt: undefined,
  entryPrice: undefined,
  stop: order.stop,
  target: order.target,
  exitAt: undefined,
  exitPrice: undefined,
  exitReason: undefined,
  resultPercent: undefined,
});

const goneFacts = (signal: StoredSignal, state: SignalState): SignalFacts => ({
  ...signal,
  state,
});

const sameFacts = (a: SignalFacts, b: SignalFacts): boolean =>
  a.state === b.state &&
  a.entryAt === b.entryAt &&
  a.exitAt === b.exitAt &&
  a.exitReason === b.exitReason &&
  sameOptional(a.orderPrice, b.orderPrice) &&
  sameOptional(a.entryPrice, b.entryPrice) &&
  sameOptional(a.stop, b.stop) &&
  sameOptional(a.target, b.target) &&
  sameOptional(a.exitPrice, b.exitPrice) &&
  sameOptional(a.resultPercent, b.resultPercent);

const contradicts = (before: SignalFacts, after: SignalFacts): boolean => {
  if (before.state === 'withdrawn' || after.state === 'withdrawn') return true;
  if (before.entryAt !== undefined) {
    if (before.entryAt !== after.entryAt) return true;
    if (!sameOptional(before.entryPrice, after.entryPrice)) return true;
  }
  if (before.exitAt === undefined) return false;
  return (
    before.exitAt !== after.exitAt ||
    before.exitReason !== after.exitReason ||
    !nearly(before.exitPrice ?? 0, after.exitPrice ?? 0)
  );
};

const update = (signal: StoredSignal, facts: SignalFacts): SignalChange[] =>
  sameFacts(signal, facts)
    ? []
    : [
        {
          kind: 'update',
          id: signal.id,
          facts,
          revised: contradicts(signal, facts),
        },
      ];

const tradeKey = (side: string, label: string, entryAt: number): string =>
  `${side}|${label}|${entryAt}`;

const inScope = (signal: StoredSignal, scope: ReconcileScope): boolean => {
  if (signal.state === 'pending') return true;
  if (signal.state === 'cancelled' || signal.entryAt === undefined)
    return false;
  return signal.exitAt === undefined || signal.exitAt >= scope.trustedFrom;
};

export const reconcile = (
  stored: readonly StoredSignal[],
  replay: Replay,
  scope: ReconcileScope,
): SignalChange[] => {
  const candidates = stored.filter((signal) => inScope(signal, scope));
  const byTrade = new Map(
    candidates
      .filter((signal) => signal.entryAt !== undefined)
      .map((signal) => [
        tradeKey(signal.side, signal.label, signal.entryAt ?? 0),
        signal,
      ]),
  );
  const waiting = candidates
    .filter((signal) => signal.state === 'pending')
    .toSorted((a, b) => a.signaledAt - b.signaledAt);
  const matched = new Set<string>();
  const changes: SignalChange[] = [];

  const takeWaiting = (
    side: SignalSide,
    label: string,
    notAfter: number,
  ): StoredSignal | undefined => {
    const found = waiting.find(
      (signal) =>
        !matched.has(signal.id) &&
        signal.side === side &&
        signal.label === label &&
        signal.signaledAt <= notAfter,
    );
    if (found) matched.add(found.id);
    return found;
  };

  for (const trade of replay.trades) {
    if (!aliveSince(trade, scope.trustedFrom)) continue;
    const known = byTrade.get(tradeKey(trade.side, trade.label, trade.entryAt));
    if (known) {
      matched.add(known.id);
      changes.push(...update(known, tradeFacts(trade, known)));
      continue;
    }
    if (trade.entryAt < scope.publishFrom) continue;
    const promoted = takeWaiting(trade.side, trade.label, trade.entryAt);
    if (promoted) {
      changes.push(...update(promoted, tradeFacts(trade, promoted)));
      continue;
    }
    changes.push({
      kind: 'create',
      signal: {
        ...tradeFacts(trade),
        side: trade.side,
        label: trade.label,
        signaledAt: trade.entryAt,
        late: trade.exitAt !== undefined || trade.entryAt < replay.lastCloseAt,
      },
    });
  }

  for (const order of replay.orders) {
    if (order.signaledAt < scope.publishFrom) continue;
    const resting = takeWaiting(order.side, order.label, Infinity);
    if (resting) {
      changes.push(...update(resting, orderFacts(order)));
      continue;
    }
    changes.push({
      kind: 'create',
      signal: {
        ...orderFacts(order),
        side: order.side,
        label: order.label,
        signaledAt: order.signaledAt,
        late: order.signaledAt < replay.lastCloseAt,
      },
    });
  }

  for (const signal of candidates) {
    if (matched.has(signal.id) || signal.state === 'withdrawn') continue;
    const state = signal.state === 'pending' ? 'cancelled' : 'withdrawn';
    changes.push({
      kind: 'update',
      id: signal.id,
      facts: goneFacts(signal, state),
      revised: state === 'withdrawn',
    });
  }

  return changes;
};
