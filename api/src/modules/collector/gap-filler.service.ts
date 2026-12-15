import { Injectable } from '@nestjs/common';

import { RESOLUTION_SECONDS } from '#/market-data/market-data.types';
import {
  CandleSink,
  CoverageStore,
  type CollectionTask,
} from './collector.ports';
import { splitInterval, subtractIntervals, type Interval } from './intervals';

const CHUNK_CANDLES = 5000;

export interface FillReport {
  gaps: number;
  chunks: number;
  candles: number;
}

const stepMs = (task: CollectionTask): number =>
  RESOLUTION_SECONDS[task.resolution] * 1000;

@Injectable()
export class GapFiller {
  constructor(
    private readonly coverage: CoverageStore,
    private readonly sink: CandleSink,
  ) {}

  async fill(
    task: CollectionTask,
    signal: AbortSignal,
    now = Date.now(),
  ): Promise<FillReport> {
    const range = { from: task.since.getTime(), to: now - stepMs(task) };
    const covered = await this.coverage.covered(task);
    const gaps = subtractIntervals(range, covered);
    return this.collect(task, gaps, signal);
  }

  async consolidate(
    task: CollectionTask,
    windowMs: number,
    signal: AbortSignal,
    now = Date.now(),
  ): Promise<FillReport> {
    const to = now - stepMs(task);
    const from = Math.max(task.since.getTime(), to - windowMs);
    return this.collect(task, [{ from, to }], signal);
  }

  private async collect(
    task: CollectionTask,
    gaps: Interval[],
    signal: AbortSignal,
  ): Promise<FillReport> {
    const chunkMs = stepMs(task) * CHUNK_CANDLES;
    const report: FillReport = { gaps: gaps.length, chunks: 0, candles: 0 };
    for (const gap of gaps) {
      for (const chunk of splitInterval(gap, chunkMs)) {
        const written = await this.fetchInto(task, chunk, signal);
        if (written === undefined) return report;
        await this.coverage.markCovered(task, chunk);
        report.chunks += 1;
        report.candles += written;
      }
    }
    return report;
  }

  private async fetchInto(
    task: CollectionTask,
    chunk: Interval,
    signal: AbortSignal,
  ): Promise<number | undefined> {
    let written = 0;
    const pages = task.provider.candles({
      symbol: task.symbol,
      resolution: task.resolution,
      from: new Date(chunk.from),
      to: new Date(chunk.to),
    });
    for await (const page of pages) {
      await this.sink.write(task, page);
      written += page.length;
      if (signal.aborted) return undefined;
    }
    return signal.aborted ? undefined : written;
  }
}
