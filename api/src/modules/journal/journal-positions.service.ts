import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { AuthzService } from '@core/authz';
import { PrismaService } from '@core/database';
import { ownerOf, type Principal } from '@core/principal';
import { correlation } from './correlation';
import type { JournalSettings } from './journal-settings';
import { JournalSettingsService } from './journal-settings.service';
import { tradeInclude, tradeView } from './journal-views';
import type { ContextQuery, PositionsQuery } from './journal.schemas';
import type {
  OtherPosition,
  PositionView,
  TradeContext,
  TradeView,
} from './journal.types';
import { JournalAccounts } from './journal-accounts.service';
import { MarketOutlook, pushOf, type Outlook } from './market-outlook.service';
import {
  MarketPrices,
  type MarketPrice,
  type Rate,
} from './market-prices.service';
import { profit } from './trade-math';

const MAX_POSITIONS = 500;
const NO_OUTLOOK: Outlook = { bias: undefined, releases: [] };

const openRisk = (view: PositionView): number | null => {
  if (view.stopResult === null) return null;
  return Math.max(0, -view.stopResult);
};

@Injectable()
export class JournalPositions {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
    private readonly accounts: JournalAccounts,
    private readonly settings: JournalSettingsService,
    private readonly prices: MarketPrices,
    private readonly outlook: MarketOutlook,
  ) {}

  async list(
    principal: Principal,
    query: PositionsQuery,
  ): Promise<PositionView[]> {
    const { owner } = ownerOf(principal);
    const [settings, rows, seesEconomy] = await Promise.all([
      this.settings.current(owner),
      this.prisma.journalTrade.findMany({
        where: {
          account: { owner, ...(query.account ? {} : { archived: false }) },
          status: 'open',
          accountId: query.account,
          instrumentId: query.instrument,
        },
        include: tradeInclude,
        orderBy: [{ entryAt: 'desc' }, { id: 'desc' }],
        take: MAX_POSITIONS,
      }),
      this.outlook.allowed(principal),
    ]);
    const trades = rows.map(tradeView);
    const followed = trades.filter((trade) => trade.instrumentId !== null);
    const [prices, rates, outlooks] = await Promise.all([
      this.prices.latest(followed.flatMap((trade) => trade.instrumentId ?? [])),
      this.rates(trades),
      seesEconomy
        ? this.outlook.forSymbols(
            followed.map((trade) => trade.symbol),
            settings,
          )
        : new Map<string, Outlook>(),
    ]);
    return trades.map((trade) =>
      this.view(
        trade,
        prices.get(trade.instrumentId ?? ''),
        trade.fixedRate ??
          rates.get(`${trade.quoteCurrency}|${trade.currency}`)?.value ??
          null,
        outlooks.get(trade.symbol) ?? NO_OUTLOOK,
        settings,
      ),
    );
  }

  async context(
    principal: Principal,
    query: ContextQuery,
  ): Promise<TradeContext> {
    const { owner } = ownerOf(principal);
    const row = await this.accounts.owned(owner, query.account);
    const instrument = query.instrument
      ? await this.instrument(principal, query.instrument)
      : undefined;
    const quoteCurrency =
      query.quote ??
      (instrument ? await this.outlook.quoteCurrency(instrument.symbol) : null);
    const [account, settings, prices, rate, open, dayResult, last, sees] =
      await Promise.all([
        this.accounts.view(row),
        this.settings.current(owner),
        this.prices.latest(query.instrument ? [query.instrument] : []),
        quoteCurrency ? this.prices.rate(quoteCurrency, row.currency) : null,
        this.list(principal, { account: row.id }),
        this.dayResult(row.id, query.dayStart),
        this.lastContractSize(owner, query.instrument),
        this.outlook.allowed(principal),
      ]);
    const outlook =
      instrument && sees
        ? (await this.outlook.forSymbols([instrument.symbol], settings)).get(
            instrument.symbol,
          )
        : undefined;
    const price = prices.get(query.instrument ?? '');
    return {
      accountId: row.id,
      currency: row.currency,
      balance: account.balance,
      balanceComplete: account.unknownResults === 0,
      quoteCurrency,
      rate: rate?.value ?? null,
      rateAt: rate?.at?.toISOString() ?? null,
      bid: price?.bid ?? null,
      ask: price?.ask ?? null,
      priceAt: price?.at.toISOString() ?? null,
      contractSize: last,
      dayResult,
      others: await this.others(open, query.instrument, settings),
      economyScore: outlook?.bias?.score ?? null,
      releases: outlook?.releases ?? [],
      settings,
    };
  }

  private view(
    trade: TradeView,
    price: MarketPrice | undefined,
    rate: number | null,
    { bias, releases }: Outlook,
    settings: JournalSettings,
  ): PositionView {
    const at = (level: number | null | undefined): number | null =>
      level === null || level === undefined
        ? null
        : profit(trade, trade.remaining, level, rate);
    return {
      ...trade,
      bid: price?.bid ?? null,
      ask: price?.ask ?? null,
      priceAt: price?.at.toISOString() ?? null,
      moneyPerPoint:
        rate === null ? null : trade.remaining * trade.contractSize * rate,
      openResult: at(trade.side === 'long' ? price?.bid : price?.ask),
      stopResult: at(trade.stop),
      targetResult: at(trade.target),
      economy: pushOf(bias, trade.side, settings.economyAt),
      releases,
    };
  }

  private async rates(
    trades: readonly TradeView[],
  ): Promise<Map<string, Rate | null>> {
    const pairs = new Map(
      trades
        .filter((trade) => trade.fixedRate === null)
        .map((trade) => [`${trade.quoteCurrency}|${trade.currency}`, trade]),
    );
    const rates = await Promise.all(
      [...pairs].map(
        async ([key, trade]) =>
          [
            key,
            await this.prices.rate(trade.quoteCurrency, trade.currency),
          ] as const,
      ),
    );
    return new Map(rates);
  }

  private async others(
    open: readonly PositionView[],
    instrumentId: string | undefined,
    settings: JournalSettings,
  ): Promise<OtherPosition[]> {
    const ids = open.flatMap((trade) => trade.instrumentId ?? []);
    const days =
      instrumentId && ids.length > 0
        ? await this.prices.days([instrumentId, ...ids], settings.sameBetDays)
        : new Map();
    const own = instrumentId ? days.get(instrumentId) : undefined;
    return open.map((trade) => {
      const other = days.get(trade.instrumentId ?? '');
      const same = trade.instrumentId === instrumentId;
      return {
        tradeId: trade.id,
        symbol: trade.symbol,
        side: trade.side,
        risk: openRisk(trade),
        correlation: same ? 1 : own && other ? correlation(own, other) : null,
      };
    });
  }

  private async dayResult(accountId: string, since: Date): Promise<number> {
    const [exits, closed] = await Promise.all([
      this.prisma.journalExit.aggregate({
        where: { at: { gte: since }, trade: { accountId } },
        _sum: { result: true },
      }),
      this.prisma.journalTrade.aggregate({
        where: { accountId, exitAt: { gte: since } },
        _sum: { fees: true },
      }),
    ]);
    return (
      (exits._sum.result?.toNumber() ?? 0) - (closed._sum.fees?.toNumber() ?? 0)
    );
  }

  private async lastContractSize(
    owner: string,
    instrumentId: string | undefined,
  ): Promise<number | null> {
    if (!instrumentId) return null;
    const last = await this.prisma.journalTrade.findFirst({
      where: { instrumentId, account: { owner }, source: { not: 'chart' } },
      orderBy: { createdAt: 'desc' },
      select: { contractSize: true },
    });
    return last?.contractSize.toNumber() ?? null;
  }

  private async instrument(
    principal: Principal,
    id: string,
  ): Promise<{ symbol: string }> {
    const allowed = await this.authz.check(principal, 'instrument', id, 'view');
    const row = allowed
      ? await this.prisma.instrument.findUnique({
          where: { id },
          select: { symbol: true },
        })
      : null;
    if (!row) throw notFound('instrument_not_found');
    return row;
  }
}
