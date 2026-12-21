import { Observable, ReplaySubject } from 'rxjs';

import type { PriceSide } from '#/chart/chart.schemas';
import {
  applyPrice,
  quotePrice,
  type BarFrame,
  type LiveBar,
} from './bar-logic';
import type { LiveQuote } from './stream.schemas';

export interface BarRequest extends BarFrame {
  instrument: string;
  side: PriceSide;
}

interface Entry {
  subject: ReplaySubject<LiveBar>;
  users: number;
  stop: () => void;
}

const keyOf = (request: BarRequest): string =>
  [request.instrument, request.stepMs, request.offsetMs, request.side].join(
    '|',
  );

export class SharedBars {
  private readonly entries = new Map<string, Entry>();

  constructor(
    private readonly quotes: (instrument: string) => Observable<LiveQuote>,
    private readonly seed: (
      request: BarRequest,
    ) => Promise<LiveBar | undefined>,
    private readonly warn: (message: string) => void,
  ) {}

  bars(request: BarRequest): Observable<LiveBar> {
    return new Observable<LiveBar>((subscriber) => {
      const key = keyOf(request);
      const entry = this.entries.get(key) ?? this.open(key, request);
      entry.users += 1;
      const inner = entry.subject.subscribe(subscriber);
      return () => {
        inner.unsubscribe();
        entry.users -= 1;
        if (entry.users > 0) return;
        entry.stop();
        this.entries.delete(key);
      };
    });
  }

  private open(key: string, request: BarRequest): Entry {
    const subject = new ReplaySubject<LiveBar>(1);
    const queue: LiveQuote[] = [];
    let bar: LiveBar | undefined;
    let seeded = false;
    const push = (quote: LiveQuote): void => {
      bar = applyPrice(
        bar,
        quote.time,
        quotePrice(quote, request.side),
        request,
      );
      subject.next(bar);
    };
    const subscription = this.quotes(request.instrument).subscribe((quote) => {
      if (seeded) push(quote);
      else queue.push(quote);
    });
    void this.seed(request)
      .then((seed) => {
        bar = seed;
        if (seed) subject.next(seed);
      })
      .catch((error: unknown) => {
        this.warn(`${key}: seed failed: ${String(error)}`);
      })
      .finally(() => {
        seeded = true;
        for (const quote of queue.splice(0)) push(quote);
      });
    const entry: Entry = {
      subject,
      users: 0,
      stop: () => subscription.unsubscribe(),
    };
    this.entries.set(key, entry);
    return entry;
  }
}
