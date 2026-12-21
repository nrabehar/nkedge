import { Observable, Subject } from 'rxjs';
import { describe, expect, it } from 'vitest';

import type { LiveBar } from './bar-logic';
import { SharedBars, type BarRequest } from './shared-bars';
import type { LiveQuote } from './stream.schemas';

const MIN = 60_000;
const BUCKET = Date.UTC(2026, 11, 21, 8, 0);
const request: BarRequest = {
  instrument: 'gold',
  stepMs: 15 * MIN,
  offsetMs: 0,
  side: 'bid',
};
const stored: LiveBar = {
  time: BUCKET,
  open: 10,
  high: 13,
  low: 9,
  close: 12,
  volume: 20,
};

const setup = (seed: LiveBar | null = stored) => {
  const ticks = new Subject<LiveQuote>();
  let watchers = 0;
  const feed = new SharedBars(
    () =>
      new Observable<LiveQuote>((subscriber) => {
        watchers += 1;
        const inner = ticks.subscribe(subscriber);
        return () => {
          watchers -= 1;
          inner.unsubscribe();
        };
      }),
    () => Promise.resolve(seed ?? undefined),
    () => undefined,
  );
  const tick = (minute: number, bid: number) =>
    ticks.next({
      instrument: 'gold',
      time: BUCKET + minute * MIN,
      bid,
      ask: bid + 1,
    });
  return { feed, tick, watchers: () => watchers };
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('SharedBars', () => {
  it('starts from the stored bar and extends it with each tick', async () => {
    const { feed, tick } = setup();
    const seen: LiveBar[] = [];
    feed.bars(request).subscribe((bar) => seen.push(bar));
    await settle();
    tick(4, 14);
    expect(seen[0]).toEqual(stored);
    expect(seen.at(-1)).toEqual({
      ...stored,
      high: 14,
      close: 14,
      volume: 21,
    });
  });

  it('gives every subscriber the same bar over a single quote feed', async () => {
    const { feed, tick, watchers } = setup();
    const first: LiveBar[] = [];
    const second: LiveBar[] = [];
    feed.bars(request).subscribe((bar) => first.push(bar));
    await settle();
    tick(2, 15);
    feed.bars(request).subscribe((bar) => second.push(bar));
    tick(3, 8);
    expect(watchers()).toBe(1);
    expect(second[0]).toEqual(first.at(-2));
    expect(second.at(-1)).toEqual(first.at(-1));
  });

  it('applies ticks that arrive while the stored bar is still loading', async () => {
    const { feed, tick } = setup();
    const seen: LiveBar[] = [];
    feed.bars(request).subscribe((bar) => seen.push(bar));
    tick(1, 20);
    await settle();
    expect(seen.at(-1)).toEqual({
      ...stored,
      high: 20,
      close: 20,
      volume: 21,
    });
  });

  it('opens a new bar when a tick crosses the bucket', async () => {
    const { feed, tick } = setup();
    const seen: LiveBar[] = [];
    feed.bars(request).subscribe((bar) => seen.push(bar));
    await settle();
    tick(16, 30);
    expect(seen.at(-1)).toEqual({
      time: BUCKET + 15 * MIN,
      open: 30,
      high: 30,
      low: 30,
      close: 30,
      volume: 1,
    });
  });

  it('builds from ticks alone when nothing is stored', async () => {
    const { feed, tick } = setup(null);
    const seen: LiveBar[] = [];
    feed.bars(request).subscribe((bar) => seen.push(bar));
    await settle();
    tick(1, 5);
    expect(seen.at(-1)).toMatchObject({ time: BUCKET, open: 5, volume: 1 });
  });

  it('stops listening once the last subscriber leaves', async () => {
    const { feed, watchers } = setup();
    const subscription = feed.bars(request).subscribe();
    await settle();
    expect(watchers()).toBe(1);
    subscription.unsubscribe();
    expect(watchers()).toBe(0);
  });
});
