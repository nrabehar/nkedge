import { setTimeout as sleep } from 'node:timers/promises';

import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';

import { Leadership } from '@core/leadership';
import { ConfigService } from '$config/config.service';
import { ModelCatalog } from './model-catalog.service';
import { SignalSettingsService } from './signal-settings.service';
import { TrackEvaluator, type TestCounts } from './track-evaluator.service';
import { TrackPlanner, type PlannedTrack } from './track-planner.service';
import type { SignalSettings } from './signal-settings';
import { runningStatus } from './signal-states';

@Injectable()
export class SignalEngineService
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(SignalEngineService.name);
  private readonly shutdown = new AbortController();
  private loop?: Promise<void>;

  constructor(
    private readonly config: ConfigService,
    private readonly leadership: Leadership,
    private readonly catalog: ModelCatalog,
    private readonly planner: TrackPlanner,
    private readonly evaluator: TrackEvaluator,
    private readonly settings: SignalSettingsService,
  ) {}

  onApplicationBootstrap(): void {
    this.loop = this.run();
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.shutdown.abort();
    await this.loop;
    await this.leadership.release();
  }

  private async run(): Promise<void> {
    const { intervalMs } = this.config.signals;
    while (!this.shutdown.signal.aborted) {
      try {
        const leadership = await this.leadership.claim();
        if (leadership) {
          await this.cycle(AbortSignal.any([leadership, this.shutdown.signal]));
        }
      } catch (error) {
        this.logger.error(`cycle failed: ${String(error)}`);
      }
      await sleep(intervalMs, undefined, {
        signal: this.shutdown.signal,
      }).catch(() => undefined);
    }
  }

  private async cycle(signal: AbortSignal): Promise<void> {
    const settings = await this.settings.current();
    const plan = await this.planner.plan(await this.catalog.enabled());
    for (const track of plan.retired) {
      if (signal.aborted) return;
      await this.evaluator.retire(track, Date.now());
    }
    for (const broken of plan.broken) {
      if (signal.aborted) return;
      await this.evaluator.breakDown(broken, Date.now());
    }
    const started = Date.now();
    const counts: TestCounts = {
      tests: plan.planned.length,
      trials: plan.planned.filter((item) => item.track.status === 'trial')
        .length,
    };
    const running = plan.planned.filter((item) =>
      runningStatus(item.track.status),
    );
    const idle = plan.planned.filter(
      (item) => !runningStatus(item.track.status),
    );
    for (const planned of running) {
      if (signal.aborted) return;
      await this.evaluate(planned, settings, counts);
    }
    for (const planned of idle) {
      if (signal.aborted) return;
      if (Date.now() - started > this.config.signals.intervalMs) return;
      await this.evaluate(planned, settings, counts);
    }
  }

  private async evaluate(
    planned: PlannedTrack,
    settings: SignalSettings,
    counts: TestCounts,
  ): Promise<void> {
    try {
      await this.evaluator.evaluate(planned, settings, counts, Date.now());
    } catch (error) {
      this.logger.error(`track ${planned.track.id}: ${String(error)}`);
    }
  }
}
