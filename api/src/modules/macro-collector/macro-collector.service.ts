import { setTimeout as sleep } from 'node:timers/promises';

import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';

import { PrismaService } from '@core/database';
import { Leadership } from '@core/leadership';
import { ConfigService } from '$config/config.service';
import { MacroSettingsService, SourceCatalog } from '#/macro-data';
import { ConnectorPool } from './connector-pool.service';
import { byUrgency } from './collection-plan';
import { SourceRunner, type ScheduledSource } from './source-runner.service';

const SOURCE_FIELDS = {
  id: true,
  name: true,
  connector: true,
  config: true,
  pollSeconds: true,
  updatedAt: true,
  state: {
    select: {
      lastAttemptAt: true,
      lastSuccessAt: true,
      failures: true,
      lastError: true,
      nextRunAt: true,
      backfilledFrom: true,
    },
  },
} as const;

const SHUTDOWN_GRACE_MS = 5000;

@Injectable()
export class MacroCollectorService
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(MacroCollectorService.name);
  private readonly shutdown = new AbortController();
  private readonly running = new Map<string, Promise<void>>();
  private loop?: Promise<void>;
  private defaultsChecked = false;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly leadership: Leadership,
    private readonly catalog: SourceCatalog,
    private readonly settings: MacroSettingsService,
    private readonly pool: ConnectorPool,
    private readonly runner: SourceRunner,
  ) {}

  onApplicationBootstrap(): void {
    this.loop = this.run();
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.shutdown.abort();
    await this.loop;
    await Promise.race([
      Promise.allSettled(this.running.values()),
      sleep(SHUTDOWN_GRACE_MS),
    ]);
    await this.leadership.release();
  }

  private async run(): Promise<void> {
    while (!this.shutdown.signal.aborted) {
      try {
        if (await this.leadership.claim()) await this.cycle();
      } catch (error) {
        this.logger.error(`cycle failed: ${String(error)}`);
      }
      await sleep(this.config.macro.tickMs, undefined, {
        signal: this.shutdown.signal,
      }).catch(() => undefined);
    }
  }

  private async cycle(): Promise<void> {
    if (!this.defaultsChecked) {
      const installed = await this.catalog.installDefaults();
      if (installed > 0) {
        this.logger.log(`installed ${installed} default sources`);
      }
      this.defaultsChecked = true;
    }
    const settings = await this.settings.current();
    const sources: ScheduledSource[] = await this.prisma.macroSource.findMany({
      where: { enabled: true },
      select: SOURCE_FIELDS,
      orderBy: { createdAt: 'asc' },
    });
    this.pool.forget(new Set(sources.map((source) => source.id)));
    const now = new Date();
    for (const source of byUrgency(sources)) {
      if (this.running.size >= this.config.macro.concurrency) return;
      if (this.running.has(source.id)) continue;
      const { due, burst } = await this.runner.isDue(source, settings, now);
      if (!due) continue;
      const job = this.runner
        .run(source, settings, burst)
        .finally(() => this.running.delete(source.id));
      this.running.set(source.id, job);
    }
  }
}
