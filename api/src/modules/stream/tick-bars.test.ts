import { Observable, Subject } from 'rxjs';
import { describe, expect, it } from 'vitest';

import {
  applyTickPrice,
  EMPTY_TICK_STATE,
  SharedTickBars,
  type TickBarState,
  type TickEvent,
} from './tick-bars';
import type { LiveQuote } from './stream.schemas';

const T0 = Date.UTC(2026, 11, 21, 8, 0, 0);

const feed = (
  prices: readonly { at: number; price: number }[],
  ticks: number,
): TickBarState =>
  prices.reduce(
    (state, item) =>
      applyTickPrice(state, T0 + item.at, item.price, ticks).state,
    EMPTY_TICK_STATE,
  );

describe('applyTickPrice', () => {
  it('fills a bar with the requested number of ticks, then opens the next', () => {
    const state = feed(
      [
        { at: 100, price: 10 },
        { at: 200, price: 12 },
        { at: 300, price: 9 },
        { at: 400, price: 11 },
      ],
      3,
    );
    expect(state.bars).toEqual([
      { time: T0, open: 10, high: 12, low: 9, close: 9, volume: 3 },
      { time: T0 + 1000, open: 11, high: 11, low: 11, close: 11, volume: 1 },
    ]);
  });

  it('ignores a quote that leaves the price unchanged', () => {
    const first = applyTickPrice(EMPTY_TICK_STATE, T0, 10, 2);
    const repeat = applyTickPrice(first.state, T0 + 50, 10, 2);
    expect(repeat.bar).toBeUndefined();
    expect(repeat.state).toBe(first.state);
  });

  it('keeps bar times strictly increasing when ticks arrive within one second', () => {
    const state = feed(
      [
        { at: 0, price: 1 },
        { at: 100, price: 2 },
        { at: 200, price: 3 },
      ],
      1,
    );
    expect(state.bars.map((bar) => bar.time)).toEqual([
      T0,
      T0 + 1000,
      T0 + 2000,
    ]);
  });
});

describe('SharedTickBars', () => {
  const setup = () => {
    const quotes = new Subject<LiveQuote>();
    let watchers = 0;
    const shared = new SharedTickBars(
      () =>
        new Observable<LiveQuote>((subscriber) => {
          watchers += 1;
          const inner = quotes.subscribe(subscriber);
          return () => {
            watchers -= 1;
            inner.unsubscribe();
          };
        }),
    );
    const quote = (at: number, bid: number): LiveQuote => ({
      instrument: 'gold',
      time: T0 + at,
      bid,
      ask: bid + 1,
    });
    return { quotes, shared, quote, watchers: () => watchers };
  };
  const request = { instrument: 'gold', ticks: 2, side: 'bid' } as const;

  it('gives a late subscriber the same bars as an early one', () => {
    const { quotes, shared, quote } = setup();
    const early: TickEvent[] = [];
    shared.events(request).subscribe((event) => early.push(event));
    quotes.next(quote(0, 10));
    quotes.next(quote(1000, 11));
    quotes.next(quote(2000, 12));
    const late: TickEvent[] = [];
    shared.events(request).subscribe((event) => late.push(event));
    const snapshot = late[0];
    expect(snapshot?.type).toBe('snapshot');
    expect(snapshot?.type === 'snapshot' && snapshot.bars).toHaveLength(2);
    expect(early.at(-1)).toMatchObject({ type: 'bar', bar: { open: 12 } });
  });

  it('stops listening to quotes when the last subscriber leaves', () => {
    const { shared, watchers } = setup();
    const a = shared.events(request).subscribe();
    const b = shared.events(request).subscribe();
    expect(watchers()).toBe(1);
    a.unsubscribe();
    expect(watchers()).toBe(1);
    b.unsubscribe();
    expect(watchers()).toBe(0);
  });
});
