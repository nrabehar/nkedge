import { Injectable } from '@nestjs/common';

import { stepMs as resolutionStepMs } from '#/market-data/market-data.types';
import {
  CandleSink,
  CoverageStore,
  type CollectionTask,
} from './collector.ports';
import {
  splitInterval,
  splitIntervalBackwards,
  subtractIntervals,
  type Interval,
} from './intervals';

const CHUNK_CANDLES = 5000;
const HISTORY_END_EMPTY_MS = 30 * 86_400_000;
const NO_DATA_GIVE_UP_MS = 365 * 86_400_000;

export interface FillReport {
  gaps: number;
  chunks: number;
  candles: number;
  unfinished: boolean;
}

const stepMs = (task: CollectionTask): number =>
  resolutionStepMs(task.resolution);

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
    budget = Infinity,
  ): Promise<FillReport> {
    const range = { from: task.since.getTime(), to: now - stepMs(task) };
    const covered = await this.coverage.covered(task);
    const gaps = subtractIntervals(range, covered);
    return this.collect(task, gaps, signal, budget);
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
    budget = Infinity,
  ): Promise<FillReport> {
    const chunkMs = stepMs(task) * CHUNK_CANDLES;
    const report: FillReport = {
      gaps: gaps.length,
      chunks: 0,
      candles: 0,
      unfinished: false,
    };
    for (const gap of gaps.toReversed()) {
      if (task.allHistory) {
        const outcome = await this.collectBackwards(
          task,
          gap,
          chunkMs,
          signal,
          budget - report.chunks,
        );
        report.chunks += outcome.chunks;
        report.candles += outcome.candles;
        if (outcome.aborted) return report;
        if (outcome.unfinished) {
          report.unfinished = true;
          return report;
        }
        continue;
      }
      for (const chunk of splitInterval(gap, chunkMs)) {
        if (report.chunks >= budget) {
          report.unfinished = true;
          return report;
        }
        const written = await this.fetchInto(task, chunk, signal);
        if (written === undefined) return report;
        await this.coverage.markCovered(task, chunk);
        report.chunks += 1;
        report.candles += written;
      }
    }
    return report;
  }

  private async collectBackwards(
    task: CollectionTask,
    gap: Interval,
    chunkMs: number,
    signal: AbortSignal,
    budget: number,
  ): Promise<{
    chunks: number;
    candles: number;
    aborted: boolean;
    unfinished: boolean;
  }> {
    const outcome = {
      chunks: 0,
      candles: 0,
      aborted: false,
      unfinished: false,
    };
    const first = await this.coverage.firstCandle(task);
    let emptyMs = first !== undefined && gap.to <= first ? first - gap.to : 0;
    for (const chunk of splitIntervalBackwards(gap, chunkMs)) {
      if (outcome.chunks >= budget) {
        outcome.unfinished = true;
        break;
      }
      const written = await this.fetchInto(task, chunk, signal);
      if (written === undefined) return { ...outcome, aborted: true };
      await this.coverage.markCovered(task, chunk);
      outcome.chunks += 1;
      outcome.candles += written;
      emptyMs = written === 0 ? emptyMs + (chunk.to - chunk.from) : 0;
      if (outcome.candles === 0 && emptyMs >= NO_DATA_GIVE_UP_MS) break;
      if (
        (outcome.candles > 0 || first !== undefined) &&
        emptyMs >= HISTORY_END_EMPTY_MS &&
        chunk.from > gap.from
      ) {
        await this.coverage.markCovered(task, {
          from: gap.from,
          to: chunk.from,
        });
        break;
      }
    }
    return outcome;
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
