import { Observable, Subject } from 'rxjs';

import type { PriceSide } from '#/chart/chart.schemas';
import type { LiveBar } from './bar-logic';
import { quotePrice } from './bar-logic';
import type { LiveQuote } from './stream.schemas';

export const MAX_TICK_BARS = 5000;
const SECOND_MS = 1000;

export interface TickBarRequest {
  instrument: string;
  ticks: number;
  side: PriceSide;
}

export interface TickBarState {
  bars: LiveBar[];
  inLast: number;
  lastPrice: number | undefined;
}

export type TickEvent =
  | { type: 'snapshot'; bars: LiveBar[] }
  | { type: 'bar'; bar: LiveBar };

export const EMPTY_TICK_STATE: TickBarState = {
  bars: [],
  inLast: 0,
  lastPrice: undefined,
};

export const applyTickPrice = (
  state: TickBarState,
  time: number,
  price: number,
  ticks: number,
): { state: TickBarState; bar: LiveBar | undefined } => {
  if (price === state.lastPrice) return { state, bar: undefined };
  const last = state.bars.at(-1);
  if (last && state.inLast < ticks) {
    const bar: LiveBar = {
      ...last,
      high: Math.max(last.high, price),
      low: Math.min(last.low, price),
      close: price,
      volume: last.volume + 1,
    };
    return {
      state: {
        bars: [...state.bars.slice(0, -1), bar],
        inLast: state.inLast + 1,
        lastPrice: price,
      },
      bar,
    };
  }
  const start = Math.max(
    Math.floor(time / SECOND_MS) * SECOND_MS,
    last ? last.time + SECOND_MS : 0,
  );
  const bar: LiveBar = {
    time: start,
    open: price,
    high: price,
    low: price,
    close: price,
    volume: 1,
  };
  return {
    state: {
      bars: [...state.bars, bar].slice(-MAX_TICK_BARS),
      inLast: 1,
      lastPrice: price,
    },
    bar,
  };
};

interface Entry {
  updates: Subject<LiveBar>;
  state: TickBarState;
  users: number;
  stop: () => void;
}

export class SharedTickBars {
  private readonly entries = new Map<string, Entry>();

  constructor(
    private readonly quotes: (instrument: string) => Observable<LiveQuote>,
  ) {}

  events(request: TickBarRequest): Observable<TickEvent> {
    return new Observable<TickEvent>((subscriber) => {
      const key = [request.instrument, request.ticks, request.side].join('|');
      const entry = this.entries.get(key) ?? this.open(key, request);
      entry.users += 1;
      subscriber.next({ type: 'snapshot', bars: [...entry.state.bars] });
      const inner = entry.updates.subscribe((bar) =>
        subscriber.next({ type: 'bar', bar }),
      );
      return () => {
        inner.unsubscribe();
        entry.users -= 1;
        if (entry.users > 0) return;
        entry.stop();
        this.entries.delete(key);
      };
    });
  }

  private open(key: string, request: TickBarRequest): Entry {
    const updates = new Subject<LiveBar>();
    const subscription = this.quotes(request.instrument).subscribe((quote) => {
      const next = applyTickPrice(
        entry.state,
        quote.time,
        quotePrice(quote, request.side),
        request.ticks,
      );
      entry.state = next.state;
      if (next.bar) updates.next(next.bar);
    });
    const entry: Entry = {
      updates,
      state: EMPTY_TICK_STATE,
      users: 0,
      stop: () => subscription.unsubscribe(),
    };
    this.entries.set(key, entry);
    return entry;
  }
}
