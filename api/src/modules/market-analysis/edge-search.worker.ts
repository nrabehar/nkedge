import { setTimeout as sleep } from 'node:timers/promises';

import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';

import { PrismaService } from '@core/database';
import { Leadership } from '@core/leadership';
import { AnalysisSettingsService } from './analysis-settings.service';
import { EdgeSearchService } from './edge-search.service';

const CHECK_MS = 60_000;
const HOUR_MS = 3_600_000;

@Injectable()
export class EdgeSearchWorker
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(EdgeSearchWorker.name);
  private readonly shutdown = new AbortController();
  private readonly skippedUntil = new Map<string, number>();
  private loop?: Promise<void>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly leadership: Leadership,
    private readonly settings: AnalysisSettingsService,
    private readonly search: EdgeSearchService,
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
        this.logger.error(`edge search failed: ${String(error)}`);
      }
      await sleep(CHECK_MS, undefined, {
        signal: this.shutdown.signal,
      }).catch(() => undefined);
    }
  }

  private async cycle(): Promise<void> {
    const settings = await this.settings.current();
    if (!settings.search.enabled) return;
    const instruments = await this.prisma.instrument.findMany({
      where: {
        source: { enabled: true },
        targets: { some: { enabled: true } },
      },
      select: { id: true, symbol: true },
      orderBy: { symbol: 'asc' },
    });
    const every = settings.search.everyHours * HOUR_MS;
    for (const instrument of instruments) {
      if (this.shutdown.signal.aborted) return;
      const now = Date.now();
      if ((this.skippedUntil.get(instrument.id) ?? 0) > now) continue;
      const stored = await this.search.find(instrument.id, settings);
      if (stored?.current && now - stored.computedAt.getTime() < every)
        continue;
      if (!(await this.search.ready(instrument.id, settings, now))) continue;
      this.skippedUntil.set(instrument.id, now + HOUR_MS);
      const result = await this.search.run(instrument, settings, now);
      if (result) this.skippedUntil.delete(instrument.id);
      this.logger.log(
        `${instrument.symbol}: ${result?.status ?? 'no data'} after ${result?.trials ?? 0} trials in ${Math.round((Date.now() - now) / 1000)} s`,
      );
    }
  }
}
