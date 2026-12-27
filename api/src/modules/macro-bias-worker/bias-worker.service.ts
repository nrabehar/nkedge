import { setTimeout as sleep } from 'node:timers/promises';

import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';

import { Leadership } from '@core/leadership';
import { ConfigService } from '$config/config.service';
import { BiasEngine, BiasSettingsService, BiasStore } from '#/macro-bias';
import { MacroRetention } from '#/macro-retention';
import { ToneService } from '#/macro-tone';

const HOUR_MS = 3_600_000;

@Injectable()
export class BiasWorker
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(BiasWorker.name);
  private readonly shutdown = new AbortController();
  private loop?: Promise<void>;
  private lastSnapshotAt = 0;
  private lastToneAt = 0;
  private lastPruneAt = 0;
  private lastValidationAt?: number;

  constructor(
    private readonly config: ConfigService,
    private readonly leadership: Leadership,
    private readonly settings: BiasSettingsService,
    private readonly store: BiasStore,
    private readonly engine: BiasEngine,
    private readonly tone: ToneService,
    private readonly retention: MacroRetention,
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
    while (!this.shutdown.signal.aborted) {
      try {
        if (await this.leadership.claim()) await this.cycle();
      } catch (error) {
        this.logger.error(`bias cycle failed: ${String(error)}`);
      }
      await sleep(this.config.macro.tickMs, undefined, {
        signal: this.shutdown.signal,
      }).catch(() => undefined);
    }
  }

  private async cycle(): Promise<void> {
    const settings = await this.settings.current();
    const now = new Date();
    if (now.getTime() - this.lastToneAt >= settings.tone.everySeconds * 1000) {
      this.lastToneAt = now.getTime();
      const run = await this.tone.run(settings.tone, now);
      if (run.bodies + run.lexicon + run.ai > 0) {
        this.logger.log(
          `tone: ${run.bodies} bodies, ${run.lexicon} lexicon, ${run.ai} ai`,
        );
      }
    }
    if (now.getTime() - this.lastPruneAt >= HOUR_MS) {
      this.lastPruneAt = now.getTime();
      const pruned = await this.retention.prune(now);
      const removed = Object.values(pruned).reduce((sum, n) => sum + n, 0);
      if (removed > 0) this.logger.log(`retention: ${JSON.stringify(pruned)}`);
    }
    if (now.getTime() - this.lastSnapshotAt >= settings.everySeconds * 1000) {
      this.lastSnapshotAt = now.getTime();
      await this.engine.snapshot(now, settings);
    }
    this.lastValidationAt ??=
      (await this.store.lastValidatedAt())?.getTime() ?? 0;
    if (
      now.getTime() - this.lastValidationAt >=
      settings.validation.everyHours * HOUR_MS
    ) {
      this.lastValidationAt = now.getTime();
      await this.engine.validate(now, settings);
    }
  }
}
