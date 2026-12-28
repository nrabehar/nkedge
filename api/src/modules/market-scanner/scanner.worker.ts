import { setTimeout as sleep } from 'node:timers/promises';

import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';

import { PrismaService } from '@core/database';
import { Leadership } from '@core/leadership';
import { ReactionBuilder } from './economy/reaction-builder.service';
import { InsightStore } from './insight-store.service';
import { ProfileBuilder } from './profile/profile-builder.service';
import {
  profileRules,
  type ScannerSettings,
} from './settings/scanner-settings';
import { ScannerSettingsService } from './settings/scanner-settings.service';
import { HOUR_MS } from './snapshot/price-bar';
import { PriceReader } from './snapshot/price-reader.service';
import { SnapshotBuilder } from './snapshot/snapshot-builder.service';

const MAX_AGE_MS = 10 * 60_000;
const DEFAULT_WAIT_MS = 60_000;
const RETRY_MS = HOUR_MS;

interface Market {
  id: string;
  symbol: string;
}

@Injectable()
export class ScannerWorker
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(ScannerWorker.name);
  private readonly shutdown = new AbortController();
  private readonly failedUntil = new Map<string, number>();
  private loop?: Promise<void>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly leadership: Leadership,
    private readonly settings: ScannerSettingsService,
    private readonly prices: PriceReader,
    private readonly store: InsightStore,
    private readonly snapshots: SnapshotBuilder,
    private readonly profiles: ProfileBuilder,
    private readonly reactions: ReactionBuilder,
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
      let wait = DEFAULT_WAIT_MS;
      try {
        if (await this.leadership.claim()) {
          const settings = await this.settings.current();
          wait = settings.refreshSeconds * 1000;
          await this.cycle(settings);
        }
      } catch (error) {
        this.logger.error(`market scan failed: ${String(error)}`);
      }
      await sleep(wait, undefined, { signal: this.shutdown.signal }).catch(
        () => undefined,
      );
    }
  }

  private async cycle(settings: ScannerSettings): Promise<void> {
    const markets = await this.refreshSnapshots(settings);
    await this.refreshProfiles(markets, settings);
  }

  private async refreshSnapshots(settings: ScannerSettings): Promise<Market[]> {
    const [latest, stored] = await Promise.all([
      this.prices.latest(),
      this.store.snapshots(),
    ]);
    const markets = await this.prisma.instrument.findMany({
      where: { id: { in: latest.map((item) => item.instrumentId) } },
      select: { id: true, symbol: true },
      orderBy: { symbol: 'asc' },
    });
    for (const market of markets) {
      if (this.shutdown.signal.aborted) return markets;
      const price = latest.find((item) => item.instrumentId === market.id);
      const known = stored.get(market.id);
      const fresh =
        known &&
        known.values.asOf === price?.asOf &&
        Date.now() - known.computedAt.getTime() < MAX_AGE_MS;
      if (!price || fresh) continue;
      await this.guarded(`snapshot ${market.symbol}`, async () => {
        const values = await this.snapshots.build(
          market.symbol,
          price,
          settings,
        );
        await this.store.saveSnapshot(market.id, values, new Date());
      });
    }
    return markets;
  }

  private async refreshProfiles(
    markets: readonly Market[],
    settings: ScannerSettings,
  ): Promise<void> {
    const rules = profileRules(settings);
    const [profiles, reactions, links, snapshots] = await Promise.all([
      this.store.profiles(),
      this.store.reactions(),
      this.store.links(),
      this.store.snapshots(),
    ]);
    const due = (stored: { computedAt: Date; rules: string } | undefined) =>
      !stored ||
      stored.rules !== rules ||
      Date.now() - stored.computedAt.getTime() >=
        settings.profileHours * HOUR_MS;
    for (const market of markets) {
      if (this.shutdown.signal.aborted) return;
      if (due(profiles.get(market.id))) {
        await this.guarded(`profile ${market.symbol}`, async () => {
          const values = await this.profiles.profile(
            market.id,
            settings,
            Date.now(),
          );
          await this.store.saveProfile(market.id, values, rules, new Date());
        });
      }
      const pair = snapshots.get(market.id)?.values.pair;
      if (pair && due(reactions.get(market.id))) {
        await this.guarded(`reactions ${market.symbol}`, async () => {
          const values = await this.reactions.build(
            market.id,
            [pair.base, pair.quote],
            settings,
            Date.now(),
          );
          await this.store.saveReactions(market.id, values, rules, new Date());
        });
      }
    }
    const ids = markets.map((market) => market.id);
    const known = new Set(links?.values.markets);
    if (due(links) || ids.some((id) => !known.has(id))) {
      await this.guarded('links', async () => {
        const values = await this.profiles.links(ids, settings, Date.now());
        await this.store.saveLinks(values, rules, new Date());
      });
    }
  }

  private async guarded(
    name: string,
    work: () => Promise<void>,
  ): Promise<void> {
    if ((this.failedUntil.get(name) ?? 0) > Date.now()) return;
    const started = Date.now();
    try {
      await work();
      this.failedUntil.delete(name);
      this.logger.debug(`${name} in ${Date.now() - started} ms`);
    } catch (error) {
      this.failedUntil.set(
        name,
        Date.now() + (name.startsWith('snapshot') ? DEFAULT_WAIT_MS : RETRY_MS),
      );
      this.logger.warn(`${name} failed: ${String(error)}`);
    }
  }
}
