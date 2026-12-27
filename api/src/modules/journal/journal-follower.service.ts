import { setTimeout as sleep } from 'node:timers/promises';

import {
  Inject,
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { Redis } from 'ioredis';

import { PrismaService } from '@core/database';
import { Leadership } from '@core/leadership';
import { REDIS_CLIENT } from '@core/redis';
import { stepMs } from '#/market-data';
import {
  encodeJournalEvent,
  JOURNAL_EVENTS_CHANNEL,
  type JournalEvent,
} from './journal-events';
import type { JournalSettings } from './journal-settings';
import { JournalSettingsService } from './journal-settings.service';
import { numberOrNull } from './journal-views';
import { MarketPrices } from './market-prices.service';
import { firstOf, touchOf, type Touch } from './touch';
import { TradeBook } from './trade-book.service';
import { sideOf } from './trade-math';

const CYCLE_MS = 20_000;
const REWIND_MS = 6 * 3_600_000;
const BATCH = 200;

const watchedInclude = {
  account: { select: { owner: true } },
  signal: { select: { state: true, exitAt: true, exitPrice: true } },
} as const;

type Watched = Awaited<ReturnType<JournalFollower['watched']>>[number];

const signalExit = (trade: Watched): Touch | undefined => {
  const { signal } = trade;
  if (signal?.state !== 'closed' || !signal.exitAt || !signal.exitPrice) {
    return undefined;
  }
  return {
    reason: 'signal',
    price: signal.exitPrice.toNumber(),
    at: signal.exitAt < trade.entryAt ? trade.entryAt : signal.exitAt,
  };
};

@Injectable()
export class JournalFollower
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(JournalFollower.name);
  private readonly shutdown = new AbortController();
  private loop?: Promise<void>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly leadership: Leadership,
    private readonly settings: JournalSettingsService,
    private readonly prices: MarketPrices,
    private readonly book: TradeBook,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  onApplicationBootstrap(): void {
    this.loop = this.run();
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.shutdown.abort();
    await this.loop;
    await this.leadership.release();
  }

  watched(after: string | undefined) {
    return this.prisma.journalTrade.findMany({
      where: {
        status: 'open',
        follow: true,
        id: after ? { gt: after } : undefined,
        OR: [
          { signalId: { not: null } },
          {
            instrumentId: { not: null },
            OR: [{ stop: { not: null } }, { target: { not: null } }],
          },
        ],
      },
      include: watchedInclude,
      orderBy: { id: 'asc' },
      take: BATCH,
    });
  }

  private async run(): Promise<void> {
    while (!this.shutdown.signal.aborted) {
      try {
        const leadership = await this.leadership.claim();
        if (leadership) {
          await this.cycle(AbortSignal.any([leadership, this.shutdown.signal]));
        }
      } catch (error) {
        this.logger.error(`cycle failed: ${String(error)}`);
      }
      await sleep(CYCLE_MS, undefined, { signal: this.shutdown.signal }).catch(
        () => undefined,
      );
    }
  }

  private async cycle(signal: AbortSignal): Promise<void> {
    const settings = new Map<string, JournalSettings>();
    const series = new Map<string, string | undefined>();
    let after: string | undefined;
    for (;;) {
      const trades = await this.watched(after);
      for (const trade of trades) {
        if (signal.aborted) return;
        const { owner } = trade.account;
        const rules =
          settings.get(owner) ?? (await this.settings.current(owner));
        settings.set(owner, rules);
        if (rules.followMode === 'off') continue;
        await this.follow(trade, rules, series).catch((error: unknown) => {
          this.logger.error(`trade ${trade.id}: ${String(error)}`);
        });
      }
      after = trades.at(-1)?.id;
      if (trades.length < BATCH) return;
    }
  }

  private async follow(
    trade: Watched,
    rules: JournalSettings,
    series: Map<string, string | undefined>,
  ): Promise<void> {
    if (trade.touched !== null) return;
    const touch = firstOf([
      signalExit(trade),
      await this.priceTouch(trade, series),
    ]);
    if (!touch) return;
    if (rules.followMode === 'ask') {
      await this.prisma.journalTrade.update({
        where: { id: trade.id },
        data: { touched: { ...touch, at: touch.at.toISOString() } },
      });
    } else {
      await this.book.addExit(trade.id, { ...touch, estimated: true });
    }
    await this.announce({
      kind: rules.followMode === 'ask' ? 'touched' : 'closed',
      tradeId: trade.id,
      owner: trade.account.owner,
    });
  }

  private async priceTouch(
    trade: Watched,
    series: Map<string, string | undefined>,
  ): Promise<Touch | undefined> {
    const { instrumentId } = trade;
    const levels = {
      stop: numberOrNull(trade.stop),
      target: numberOrNull(trade.target),
    };
    if (!instrumentId || (levels.stop === null && levels.target === null)) {
      return undefined;
    }
    if (!series.has(instrumentId)) {
      series.set(instrumentId, await this.prices.scanSeries(instrumentId));
    }
    const resolution = series.get(instrumentId);
    if (!resolution) return undefined;
    const from = Math.max(
      trade.entryAt.getTime(),
      trade.levelsAt.getTime(),
      (trade.checkedTo?.getTime() ?? 0) - REWIND_MS,
    );
    const started = new Date();
    const side = sideOf(trade.side);
    const candle = await this.prices.firstTouch(
      instrumentId,
      resolution,
      side,
      levels,
      new Date(from),
    );
    if (candle) {
      return touchOf({ side, ...levels }, candle, stepMs(resolution));
    }
    await this.prisma.journalTrade.updateMany({
      where: { id: trade.id, levelsAt: trade.levelsAt },
      data: { checkedTo: started },
    });
    return undefined;
  }

  private async announce(event: JournalEvent): Promise<void> {
    await this.redis
      .publish(JOURNAL_EVENTS_CHANNEL, encodeJournalEvent(event))
      .catch((error: unknown) => {
        this.logger.warn(`event not published: ${String(error)}`);
      });
  }
}
