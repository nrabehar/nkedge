import { describe, expect, it } from 'vitest';

import type { Candle, CandleRequest } from '#/market-data/market-data.types';
import type { MarketDataProvider } from '#/market-data/providers/market-data-provider';
import {
  CandleSink,
  CoverageStore,
  type CollectionTask,
} from './collector.ports';
import { GapFiller } from './gap-filler.service';
import { mergeIntervals, type Interval } from './intervals';

const MINUTE = 60_000;
const NOW = 100 * 5000 * MINUTE;

class MemoryCoverage extends CoverageStore {
  intervals: Interval[] = [];
  first: number | undefined;

  firstCandle(): Promise<number | undefined> {
    return Promise.resolve(this.first);
  }

  covered(): Promise<Interval[]> {
    return Promise.resolve(this.intervals);
  }

  markCovered(_task: CollectionTask, interval: Interval): Promise<void> {
    this.intervals = mergeIntervals([...this.intervals, interval]);
    return Promise.resolve();
  }
}

class MemorySink extends CandleSink {
  written: Candle[] = [];

  write(_task: CollectionTask, candles: Candle[]): Promise<void> {
    this.written.push(...candles);
    return Promise.resolve();
  }
}

const candle = (time: number): Candle => {
  const price = { open: '1', high: '1', low: '1', close: '1' };
  return { time: new Date(time), bid: price, ask: price, volume: 1 };
};

class FakeProvider implements MarketDataProvider {
  requests: CandleRequest[] = [];
  failAt: number | undefined;
  historyStart: number | undefined;

  testConnection(): Promise<void> {
    return Promise.resolve();
  }

  listInstruments(): Promise<[]> {
    return Promise.resolve([]);
  }

  // oxlint-disable-next-line require-yield
  async *candles(request: CandleRequest): AsyncGenerator<Candle[]> {
    this.requests.push(request);
    if (this.failAt !== undefined && request.from.getTime() >= this.failAt) {
      throw new Error('provider down');
    }
    if (
      this.historyStart !== undefined &&
      request.to.getTime() <= this.historyStart
    ) {
      return;
    }
    yield [candle(request.from.getTime())];
  }

  dispose(): Promise<void> {
    return Promise.resolve();
  }
}

const setup = (since = 0, allHistory = false) => {
  const provider = new FakeProvider();
  const coverage = new MemoryCoverage();
  const sink = new MemorySink();
  const filler = new GapFiller(coverage, sink);
  const task: CollectionTask = {
    key: 'src:EURUSD:M1',
    instrumentId: 'id',
    provider,
    symbol: 'EURUSD',
    resolution: 'M1',
    since: new Date(since),
    allHistory,
  };
  return { provider, coverage, sink, filler, task };
};

describe('GapFiller.fill', () => {
  it('collects the whole history in 5000 candle chunks on a first run', async () => {
    const { filler, provider, coverage, task } = setup(NOW - 12_000 * MINUTE);
    const report = await filler.fill(task, new AbortController().signal, NOW);
    expect(report.chunks).toBe(3);
    expect(provider.requests).toHaveLength(3);
    expect(coverage.intervals).toEqual([
      { from: NOW - 12_000 * MINUTE, to: NOW - MINUTE },
    ]);
  });

  it('only fetches what is missing on the next run', async () => {
    const { filler, provider, coverage, task } = setup(NOW - 100 * MINUTE);
    coverage.intervals = [{ from: NOW - 100 * MINUTE, to: NOW - 50 * MINUTE }];
    await filler.fill(task, new AbortController().signal, NOW);
    expect(provider.requests).toHaveLength(1);
    expect(provider.requests[0]?.from.getTime()).toBe(NOW - 50 * MINUTE);
    expect(provider.requests[0]?.to.getTime()).toBe(NOW - MINUTE);
  });

  it('does nothing when the history is already covered', async () => {
    const { filler, provider, coverage, task } = setup(NOW - 100 * MINUTE);
    coverage.intervals = [{ from: NOW - 100 * MINUTE, to: NOW - MINUTE }];
    const report = await filler.fill(task, new AbortController().signal, NOW);
    expect(report).toEqual({
      gaps: 0,
      chunks: 0,
      candles: 0,
      unfinished: false,
    });
    expect(provider.requests).toHaveLength(0);
  });

  it('stops after the chunk budget and reports unfinished work', async () => {
    const { filler, provider, task } = setup(NOW - 12_000 * MINUTE);
    const report = await filler.fill(
      task,
      new AbortController().signal,
      NOW,
      1,
    );
    expect(report.chunks).toBe(1);
    expect(report.unfinished).toBe(true);
    expect(provider.requests).toHaveLength(1);
  });

  it('keeps the chunks collected before a provider failure and resumes after it', async () => {
    const { filler, provider, coverage, task } = setup(NOW - 12_000 * MINUTE);
    provider.failAt = NOW - 2000 * MINUTE;
    await expect(
      filler.fill(task, new AbortController().signal, NOW),
    ).rejects.toThrow('provider down');
    expect(coverage.intervals).toEqual([
      { from: NOW - 12_000 * MINUTE, to: NOW - 2000 * MINUTE },
    ]);
    provider.failAt = undefined;
    provider.requests = [];
    await filler.fill(task, new AbortController().signal, NOW);
    expect(provider.requests).toHaveLength(1);
    expect(coverage.intervals).toEqual([
      { from: NOW - 12_000 * MINUTE, to: NOW - MINUTE },
    ]);
  });

  it('does not mark a chunk as covered when the run is aborted', async () => {
    const { filler, coverage, task } = setup(NOW - 100 * MINUTE);
    const controller = new AbortController();
    controller.abort();
    const report = await filler.fill(task, controller.signal, NOW);
    expect(report.chunks).toBe(0);
    expect(coverage.intervals).toEqual([]);
  });
});

describe('GapFiller.consolidate', () => {
  it('refetches the recent window even when it is marked covered', async () => {
    const { filler, provider, coverage, task } = setup(0);
    coverage.intervals = [{ from: 0, to: NOW }];
    await filler.consolidate(
      task,
      100 * MINUTE,
      new AbortController().signal,
      NOW,
    );
    expect(provider.requests).toHaveLength(1);
    expect(provider.requests[0]?.from.getTime()).toBe(
      NOW - MINUTE - 100 * MINUTE,
    );
  });

  it('never goes back before the task start', async () => {
    const { filler, provider, task } = setup(NOW - 10 * MINUTE);
    await filler.consolidate(
      task,
      1000 * MINUTE,
      new AbortController().signal,
      NOW,
    );
    expect(provider.requests[0]?.from.getTime()).toBe(NOW - 10 * MINUTE);
  });
});

describe('GapFiller with all history', () => {
  it('walks back from the newest chunk and stops once the provider has nothing older', async () => {
    const { filler, provider, coverage, task } = setup(0, true);
    provider.historyStart = NOW - 20_000 * MINUTE;
    const report = await filler.fill(task, new AbortController().signal, NOW);
    expect(provider.requests[0]?.to.getTime()).toBe(NOW - MINUTE);
    expect(provider.requests.length).toBeLessThan(40);
    expect(report.candles).toBeGreaterThan(0);
    expect(coverage.intervals).toEqual([{ from: 0, to: NOW - MINUTE }]);
  });

  it('does not conclude anything when the provider never returns data', async () => {
    const { filler, provider, coverage, task } = setup(0, true);
    provider.historyStart = NOW * 4 + MINUTE;
    const report = await filler.fill(
      task,
      new AbortController().signal,
      NOW * 4,
    );
    expect(report.candles).toBe(0);
    expect(coverage.intervals[0]?.from).not.toBe(0);
  });
});

describe('GapFiller gap order', () => {
  it('collects the most recent gap before an older, slower one', async () => {
    const { filler, provider, coverage, task } = setup(0, true);
    coverage.intervals = [
      { from: NOW - 20_000 * MINUTE, to: NOW - 10_000 * MINUTE },
    ];
    await filler.fill(task, new AbortController().signal, NOW, 1);
    expect(provider.requests).toHaveLength(1);
    expect(provider.requests[0]?.to.getTime()).toBe(NOW - MINUTE);
  });
});

describe('GapFiller history start', () => {
  it('stops crawling back once the provider has nothing before the first stored candle', async () => {
    const { filler, provider, coverage, task } = setup(0, true);
    const first = NOW - 50_000 * MINUTE;
    provider.historyStart = first;
    coverage.first = first;
    coverage.intervals = [{ from: first, to: NOW - MINUTE }];
    let passes = 0;
    let unfinished = true;
    while (unfinished && passes < 20) {
      const report = await filler.fill(
        task,
        new AbortController().signal,
        NOW,
        2,
      );
      unfinished = report.unfinished;
      passes += 1;
    }
    expect(unfinished).toBe(false);
    expect(passes).toBeLessThan(10);
    expect(coverage.intervals).toEqual([{ from: 0, to: NOW - MINUTE }]);
  });
});
