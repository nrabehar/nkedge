import { setTimeout as sleep } from 'node:timers/promises';

import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';

import { ConfigService } from '$config/config.service';
import { CollectionPlan, type CollectionTask } from './collector.ports';
import { GapFiller } from './gap-filler.service';
import { LeaderLock } from './leader-lock';

@Injectable()
export class CollectorService
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(CollectorService.name);
  private readonly shutdown = new AbortController();
  private readonly lastConsolidation = new Map<string, number>();
  private loop?: Promise<void>;
  private heartbeat?: NodeJS.Timeout;
  private leadership?: AbortController;

  constructor(
    private readonly config: ConfigService,
    private readonly lock: LeaderLock,
    private readonly plan: CollectionPlan,
    private readonly filler: GapFiller,
  ) {}

  onApplicationBootstrap(): void {
    this.loop = this.run();
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.shutdown.abort();
    await this.loop;
    this.stopHeartbeat();
    await this.lock.release().catch((error: unknown) => {
      this.logger.warn(`lock release failed: ${String(error)}`);
    });
  }

  private async run(): Promise<void> {
    const { intervalMs } = this.config.collector;
    while (!this.shutdown.signal.aborted) {
      try {
        if (!this.leadership && (await this.lock.acquire())) {
          this.startLeadership();
        }
        if (this.leadership) await this.cycle(this.leadership.signal);
      } catch (error) {
        this.logger.error(`cycle failed: ${String(error)}`);
      }
      await sleep(intervalMs, undefined, {
        signal: this.shutdown.signal,
      }).catch(() => undefined);
    }
  }

  private startLeadership(): void {
    const leadership = new AbortController();
    this.leadership = leadership;
    this.logger.log('leadership acquired');
    this.heartbeat = setInterval(
      () => void this.renew(leadership),
      this.lock.ttlMs / 3,
    );
  }

  private async renew(leadership: AbortController): Promise<void> {
    const held = await this.lock.renew().catch(() => false);
    if (held) return;
    this.logger.warn('leadership lost');
    leadership.abort();
    this.stopHeartbeat();
    if (this.leadership === leadership) this.leadership = undefined;
  }

  private stopHeartbeat(): void {
    clearInterval(this.heartbeat);
    this.heartbeat = undefined;
  }

  private async cycle(leadership: AbortSignal): Promise<void> {
    const signal = AbortSignal.any([leadership, this.shutdown.signal]);
    const tasks = await this.plan.tasks();
    for (const task of tasks) {
      if (signal.aborted) return;
      await this.process(task, signal);
    }
  }

  private async process(
    task: CollectionTask,
    signal: AbortSignal,
  ): Promise<void> {
    try {
      const fill = await this.filler.fill(task, signal);
      if (fill.candles > 0)
        this.logger.log(`${task.key} filled ${fill.candles}`);
      if (!this.consolidationDue(task.key)) return;
      const { consolidateWindowMs } = this.config.collector;
      const report = await this.filler.consolidate(
        task,
        consolidateWindowMs,
        signal,
      );
      if (!signal.aborted) this.lastConsolidation.set(task.key, Date.now());
      this.logger.log(`${task.key} consolidated ${report.candles}`);
    } catch (error) {
      this.logger.error(`${task.key} failed: ${String(error)}`);
    }
  }

  private consolidationDue(key: string): boolean {
    const last = this.lastConsolidation.get(key) ?? 0;
    return Date.now() - last >= this.config.collector.consolidateIntervalMs;
  }
}
