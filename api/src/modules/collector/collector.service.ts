import { setTimeout as sleep } from 'node:timers/promises';

import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';

import { Leadership } from '@core/leadership';
import { ConfigService } from '$config/config.service';
import { CollectionPlan, type CollectionTask } from './collector.ports';
import { GapFiller, type FillReport } from './gap-filler.service';
import { SeriesKeeper } from './series-keeper.service';
import { TickRecorder } from './tick-recorder.service';

@Injectable()
export class CollectorService
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(CollectorService.name);
  private readonly shutdown = new AbortController();
  private readonly lastConsolidation = new Map<string, number>();
  private loop?: Promise<void>;
  private recording?: Promise<void>;
  private recordingFor?: AbortSignal;

  constructor(
    private readonly config: ConfigService,
    private readonly leadership: Leadership,
    private readonly plan: CollectionPlan,
    private readonly filler: GapFiller,
    private readonly keeper: SeriesKeeper,
    private readonly recorder: TickRecorder,
  ) {}

  onApplicationBootstrap(): void {
    this.loop = this.run();
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.shutdown.abort();
    await this.loop;
    await this.recording;
    await this.leadership.release();
  }

  private async run(): Promise<void> {
    const { intervalMs } = this.config.collector;
    while (!this.shutdown.signal.aborted) {
      try {
        const leadership = await this.leadership.claim();
        if (leadership) {
          this.keepRecording(leadership);
          await this.cycle(leadership);
        }
      } catch (error) {
        this.logger.error(`cycle failed: ${String(error)}`);
      }
      await sleep(intervalMs, undefined, {
        signal: this.shutdown.signal,
      }).catch(() => undefined);
    }
  }

  private keepRecording(leadership: AbortSignal): void {
    if (this.recordingFor === leadership) return;
    this.recordingFor = leadership;
    this.recording = this.recorder.record(
      AbortSignal.any([leadership, this.shutdown.signal]),
    );
  }

  private async cycle(leadership: AbortSignal): Promise<void> {
    const signal = AbortSignal.any([leadership, this.shutdown.signal]);
    let unfinished = true;
    while (unfinished && !signal.aborted) {
      const tasks = await this.plan.tasks();
      const reports = await this.inBatches(tasks, (task) =>
        this.process(task, signal),
      );
      unfinished = reports.some((report) => report?.unfinished);
      await this.keeper.maintain(signal);
    }
  }

  private async inBatches<Item, Result>(
    items: Item[],
    work: (item: Item) => Promise<Result>,
  ): Promise<Result[]> {
    const results: Result[] = [];
    let next = 0;
    const worker = async (): Promise<void> => {
      while (next < items.length) {
        const item = items[next++];
        if (item !== undefined) results.push(await work(item));
      }
    };
    const { concurrency } = this.config.collector;
    await Promise.all(Array.from({ length: concurrency }, worker));
    return results;
  }

  private async process(
    task: CollectionTask,
    signal: AbortSignal,
  ): Promise<FillReport | undefined> {
    try {
      const { chunksPerPass } = this.config.collector;
      const fill = await this.filler.fill(
        task,
        signal,
        Date.now(),
        chunksPerPass,
      );
      if (fill.candles > 0)
        this.logger.log(`${task.key} filled ${fill.candles}`);
      if (!this.consolidationDue(task.key)) return fill;
      const { consolidateWindowMs } = this.config.collector;
      const report = await this.filler.consolidate(
        task,
        consolidateWindowMs,
        signal,
      );
      if (!signal.aborted) this.lastConsolidation.set(task.key, Date.now());
      this.logger.log(`${task.key} consolidated ${report.candles}`);
      return fill;
    } catch (error) {
      this.logger.error(`${task.key} failed: ${String(error)}`);
      return undefined;
    }
  }

  private consolidationDue(key: string): boolean {
    const last = this.lastConsolidation.get(key) ?? 0;
    return Date.now() - last >= this.config.collector.consolidateIntervalMs;
  }
}
