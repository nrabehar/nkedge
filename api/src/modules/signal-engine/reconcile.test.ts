import { describe, expect, it } from 'vitest';

import { reconcile, type StoredSignal } from './reconcile';
import type { Replay, ReplayOrder, ReplayTrade } from './replay';

const scope = { trustedFrom: 100, publishFrom: 500 };

const trade = (overrides: Partial<ReplayTrade> = {}): ReplayTrade => ({
  side: 'long',
  label: 'L',
  entryAt: 600,
  entryPrice: 10,
  stop: 9,
  target: 12,
  exitAt: undefined,
  exitPrice: undefined,
  exitReason: undefined,
  resultPercent: undefined,
  ...overrides,
});

const order = (overrides: Partial<ReplayOrder> = {}): ReplayOrder => ({
  side: 'long',
  label: 'L',
  signaledAt: 600,
  price: 9.5,
  stop: 9,
  target: 12,
  ...overrides,
});

const replay = (
  trades: ReplayTrade[],
  orders: ReplayOrder[] = [],
  lastCloseAt = 600,
): Replay => ({ from: 0, lastCloseAt, trades, orders });

const stored = (overrides: Partial<StoredSignal> = {}): StoredSignal => ({
  id: 's1',
  side: 'long',
  label: 'L',
  signaledAt: 600,
  state: 'open',
  orderPrice: undefined,
  entryAt: 600,
  entryPrice: 10,
  stop: 9,
  target: 12,
  exitAt: undefined,
  exitPrice: undefined,
  exitReason: undefined,
  resultPercent: undefined,
  ...overrides,
});

describe('reconcile', () => {
  it('opens a signal for a fresh entry on the last bar', () => {
    const [change] = reconcile([], replay([trade()]), scope);
    expect(change).toMatchObject({
      kind: 'create',
      signal: { state: 'open', signaledAt: 600, late: false },
    });
  });

  it('never publishes trades from before the publishing start', () => {
    expect(reconcile([], replay([trade({ entryAt: 400 })]), scope)).toEqual([]);
  });

  it('marks a signal first seen after its bar as late', () => {
    const [change] = reconcile([], replay([trade()], [], 900), scope);
    expect(change).toMatchObject({ kind: 'create', signal: { late: true } });
  });

  it('does nothing when the replay matches what is stored', () => {
    expect(reconcile([stored()], replay([trade()]), scope)).toEqual([]);
  });

  it('closes an open signal without calling it a revision', () => {
    const closed = trade({
      exitAt: 700,
      exitPrice: 12,
      exitReason: 'target',
      resultPercent: 20,
    });
    expect(reconcile([stored()], replay([closed], [], 700), scope)).toEqual([
      {
        kind: 'update',
        id: 's1',
        revised: false,
        facts: expect.objectContaining({ state: 'closed', exitPrice: 12 }),
      },
    ]);
  });

  it('keeps the stop and target of a signal once it is closed', () => {
    const closed = trade({
      stop: undefined,
      target: undefined,
      exitAt: 700,
      exitPrice: 9,
      exitReason: 'stop',
      resultPercent: -10,
    });
    const [change] = reconcile([stored()], replay([closed], [], 700), scope);
    expect(change).toMatchObject({ facts: { stop: 9, target: 12 } });
  });

  it('follows a moving stop without calling it a revision', () => {
    const [change] = reconcile(
      [stored()],
      replay([trade({ stop: 9.5 })]),
      scope,
    );
    expect(change).toMatchObject({ kind: 'update', revised: false });
  });

  it('withdraws an open signal that the data no longer supports', () => {
    expect(reconcile([stored()], replay([]), scope)).toEqual([
      {
        kind: 'update',
        id: 's1',
        revised: true,
        facts: expect.objectContaining({ state: 'withdrawn' }),
      },
    ]);
  });

  it('flags a changed exit as a revision', () => {
    const before = stored({
      state: 'closed',
      exitAt: 700,
      exitPrice: 12,
      exitReason: 'target',
      resultPercent: 20,
    });
    const after = trade({
      exitAt: 700,
      exitPrice: 9,
      exitReason: 'stop',
      resultPercent: -10,
    });
    const [change] = reconcile([before], replay([after], [], 700), scope);
    expect(change).toMatchObject({ kind: 'update', revised: true });
  });

  it('leaves signals that ended before the trusted window alone', () => {
    const old = stored({ entryAt: 50, exitAt: 80, state: 'closed' });
    expect(reconcile([old], replay([]), scope)).toEqual([]);
  });

  it('turns a resting order into a pending signal, then fills it', () => {
    const [created] = reconcile([], replay([], [order()]), scope);
    expect(created).toMatchObject({
      kind: 'create',
      signal: { state: 'pending', orderPrice: 9.5 },
    });
    const pending = stored({
      state: 'pending',
      entryAt: undefined,
      entryPrice: undefined,
      orderPrice: 9.5,
    });
    const [filled] = reconcile(
      [pending],
      replay([trade({ entryAt: 660, entryPrice: 9.5 })], [], 660),
      scope,
    );
    expect(filled).toMatchObject({
      kind: 'update',
      id: 's1',
      revised: false,
      facts: { state: 'open', entryAt: 660, orderPrice: 9.5 },
    });
  });

  it('moves a re-placed order instead of opening a new signal', () => {
    const pending = stored({
      state: 'pending',
      entryAt: undefined,
      entryPrice: undefined,
      orderPrice: 9.5,
    });
    const [moved] = reconcile(
      [pending],
      replay([], [order({ signaledAt: 660, price: 9.4 })], 660),
      scope,
    );
    expect(moved).toMatchObject({
      kind: 'update',
      id: 's1',
      revised: false,
      facts: { state: 'pending', orderPrice: 9.4 },
    });
  });

  it('cancels a pending signal whose order disappeared', () => {
    const pending = stored({
      state: 'pending',
      entryAt: undefined,
      entryPrice: undefined,
      orderPrice: 9.5,
    });
    const [change] = reconcile([pending], replay([]), scope);
    expect(change).toMatchObject({
      kind: 'update',
      revised: false,
      facts: { state: 'cancelled' },
    });
  });

  it('restores a withdrawn signal when the trade comes back', () => {
    const gone = stored({ state: 'withdrawn' });
    const [change] = reconcile([gone], replay([trade()]), scope);
    expect(change).toMatchObject({
      kind: 'update',
      revised: true,
      facts: { state: 'open' },
    });
  });
});
