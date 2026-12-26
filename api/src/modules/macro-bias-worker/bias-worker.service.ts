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

const HOUR_MS = 3_600_000;

@Injectable()
export class BiasWorker
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(BiasWorker.name);
  private readonly shutdown = new AbortController();
  private loop?: Promise<void>;
  private lastSnapshotAt = 0;
  private lastValidationAt?: number;

  constructor(
    private readonly config: ConfigService,
    private readonly leadership: Leadership,
    private readonly settings: BiasSettingsService,
    private readonly store: BiasStore,
    private readonly engine: BiasEngine,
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
