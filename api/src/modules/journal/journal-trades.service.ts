import { Injectable } from '@nestjs/common';

import { badRequest, notFound } from '@common/errors/api.errors';
import { AuthzService, PLATFORM_ID } from '@core/authz';
import { PrismaService } from '@core/database';
import { ownerOf, type Principal } from '@core/principal';
import type { Prisma } from '$prisma/client';
import { tradeInclude, tradeView, numberOrNull } from './journal-views';
import type { TradeRow } from './journal-views';
import type {
  CreateExit,
  CreateTrade,
  ResultsQuery,
  TradesQuery,
  UpdateExit,
  UpdateTrade,
} from './journal.schemas';
import type { ResultsView, TradesPage, TradeView } from './journal.types';
import { JournalAccounts } from './journal-accounts.service';
import { MarketOutlook } from './market-outlook.service';
import { TradeBook } from './trade-book.service';
import { levelsProblem, sideOf } from './trade-math';

const MAX_RESULTS = 20_000;
const PRICED_FIELDS = [
  'size',
  'contractSize',
  'quoteCurrency',
  'fixedRate',
  'entryAt',
  'entryPrice',
] as const;

const outcomeFilter = (
  outcome: TradesQuery['outcome'],
): Prisma.JournalTradeWhereInput => {
  if (outcome === 'win') return { result: { gt: 0 } };
  if (outcome === 'loss') return { result: { lte: 0 } };
  return outcome === 'unknown' ? { result: null } : {};
};

const rejectLevels = (
  side: string,
  stop: number | null,
  target: number | null,
): void => {
  const problem = levelsProblem(sideOf(side), stop, target);
  if (problem) throw badRequest(problem);
};

@Injectable()
export class JournalTrades {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
    private readonly accounts: JournalAccounts,
    private readonly book: TradeBook,
    private readonly outlook: MarketOutlook,
  ) {}

  async list(owner: string, query: TradesQuery): Promise<TradesPage> {
    const where = this.filter(owner, query);
    const [total, rows] = await Promise.all([
      this.prisma.journalTrade.count({ where }),
      this.prisma.journalTrade.findMany({
        where,
        include: tradeInclude,
        orderBy: [
          { exitAt: { sort: 'desc', nulls: 'first' } },
          { entryAt: 'desc' },
          { id: 'desc' },
        ],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);
    return {
      total,
      page: query.page,
      limit: query.limit,
      trades: rows.map(tradeView),
    };
  }

  async one(owner: string, id: string): Promise<TradeView> {
    return tradeView(await this.owned(owner, id));
  }

  async tags(owner: string): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ tag: string }[]>`
      SELECT tag FROM (
        SELECT unnest(t."tags") AS tag FROM "journal"."trades" t
        JOIN "journal"."accounts" a ON a."id" = t."account_id"
        WHERE a."owner" = ${owner}
      ) used GROUP BY tag ORDER BY count(*) DESC, tag LIMIT 200`;
    return rows.map((row) => row.tag);
  }

  async create(principal: Principal, body: CreateTrade): Promise<TradeView> {
    const { owner } = ownerOf(principal);
    await this.accounts.owned(owner, body.accountId);
    const { exit, instrumentId, signalId, source, ...fields } = body;
    rejectLevels(body.side, body.stop, body.target);
    const instrument = instrumentId
      ? await this.instrument(principal, instrumentId)
      : undefined;
    if (signalId) await this.checkSignal(principal, signalId, instrumentId);
    const symbol = instrument?.symbol ?? body.symbol ?? '';
    const quoteCurrency =
      body.quoteCurrency ?? (await this.outlook.quoteCurrency(symbol));
    if (!quoteCurrency) throw badRequest('quote_currency_required');
    const entryAt = body.entryAt ?? new Date();
    if (exit?.at && exit.at < entryAt) throw badRequest('exit_before_entry');
    const row = await this.prisma.journalTrade.create({
      data: {
        ...fields,
        symbol,
        quoteCurrency,
        entryAt,
        levelsAt: entryAt,
        initialStop: body.stop,
        instrumentId: instrumentId ?? null,
        signalId: signalId ?? null,
        source: signalId && source === 'manual' ? 'signal' : source,
      },
    });
    const priced = await this.book.recompute(row.id);
    return tradeView(exit ? await this.exit(priced, exit) : priced);
  }

  async update(
    owner: string,
    id: string,
    patch: UpdateTrade,
  ): Promise<TradeView> {
    const row = await this.owned(owner, id);
    const stop = patch.stop === undefined ? numberOrNull(row.stop) : patch.stop;
    const target =
      patch.target === undefined ? numberOrNull(row.target) : patch.target;
    rejectLevels(row.side, stop, target);
    this.checkFacts(row, patch);
    const moved =
      patch.stop !== undefined ||
      patch.target !== undefined ||
      (patch.follow === true && !row.follow);
    const firstStop =
      row.initialStop === null && patch.stop && patch.initialStop === undefined
        ? { initialStop: patch.stop }
        : {};
    await this.prisma.journalTrade.update({
      where: { id },
      data: {
        ...patch,
        ...firstStop,
        ...(moved ? { levelsAt: new Date(), checkedTo: null } : {}),
      },
    });
    const repriced =
      PRICED_FIELDS.some((field) => patch[field] !== undefined) ||
      patch.initialStop !== undefined ||
      'initialStop' in firstStop;
    return tradeView(
      repriced ? await this.book.recompute(id) : await this.book.settle(id),
    );
  }

  async remove(owner: string, id: string): Promise<void> {
    await this.owned(owner, id);
    await this.prisma.journalTrade.delete({ where: { id } });
  }

  async addExit(
    owner: string,
    id: string,
    body: CreateExit,
  ): Promise<TradeView> {
    return tradeView(await this.exit(await this.owned(owner, id), body));
  }

  async updateExit(
    owner: string,
    id: string,
    exitId: string,
    patch: UpdateExit,
  ): Promise<TradeView> {
    await this.owned(owner, id);
    return tradeView(await this.book.changeExit(id, exitId, patch));
  }

  async removeExit(
    owner: string,
    id: string,
    exitId: string,
  ): Promise<TradeView> {
    await this.owned(owner, id);
    return tradeView(await this.book.removeExit(id, exitId));
  }

  async keepOpen(owner: string, id: string): Promise<TradeView> {
    await this.owned(owner, id);
    return tradeView(await this.book.keepOpen(id));
  }

  async results(owner: string, query: ResultsQuery): Promise<ResultsView> {
    const account = await this.accounts.owned(owner, query.account);
    const closed = { accountId: account.id, status: 'closed' };
    const exitAt = {
      ...(query.from ? { gte: query.from } : {}),
      ...(query.to ? { lt: query.to } : {}),
    };
    const [rows, unknownResults, before] = await Promise.all([
      this.prisma.journalTrade.findMany({
        where: { ...closed, exitAt, result: { not: null } },
        include: tradeInclude,
        orderBy: [{ exitAt: 'desc' }, { id: 'desc' }],
        take: MAX_RESULTS + 1,
      }),
      this.prisma.journalTrade.count({
        where: { ...closed, exitAt, result: null },
      }),
      query.from
        ? this.prisma.journalTrade.aggregate({
            where: { ...closed, exitAt: { lt: query.from } },
            _sum: { result: true },
          })
        : undefined,
    ]);
    const startingBalance = account.startingBalance.toNumber();
    return {
      currency: account.currency,
      startingBalance,
      balanceBefore: startingBalance + (before?._sum.result?.toNumber() ?? 0),
      unknownResults,
      truncated: rows.length > MAX_RESULTS,
      trades: rows
        .slice(0, MAX_RESULTS)
        .toReversed()
        .flatMap((row) =>
          row.exitAt && row.result
            ? [
                {
                  id: row.id,
                  symbol: row.symbol,
                  side: sideOf(row.side),
                  entryAt: row.entryAt.toISOString(),
                  exitAt: row.exitAt.toISOString(),
                  result: row.result.toNumber(),
                  fees: row.fees.toNumber(),
                  riskMoney: numberOrNull(row.riskMoney),
                  tags: row.tags,
                  source: row.source,
                  model: row.signal?.track.model.name ?? null,
                  estimated: row.estimated,
                },
              ]
            : [],
        ),
    };
  }

  private exit(
    row: TradeRow,
    { at, price, size, result }: CreateExit,
  ): Promise<TradeRow> {
    return this.book.addExit(row.id, {
      at: at ?? new Date(),
      price,
      size,
      result,
      reason: 'manual',
      estimated: false,
    });
  }

  private checkFacts(row: TradeRow, patch: UpdateTrade): void {
    const { entryAt, size } = patch;
    if (entryAt && row.exits.some((exit) => exit.at < entryAt)) {
      throw badRequest('exit_before_entry');
    }
    const closed = row.exits.reduce(
      (sum, exit) => sum + exit.size.toNumber(),
      0,
    );
    if (size !== undefined && size < closed) {
      throw badRequest('size_below_closed');
    }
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

  private async checkSignal(
    principal: Principal,
    id: string,
    instrumentId: string | undefined,
  ): Promise<void> {
    const signal = await this.prisma.signal.findFirst({
      where: { id, published: true },
      select: { track: { select: { instrumentId: true } } },
    });
    const allowed =
      signal !== null &&
      signal.track.instrumentId === instrumentId &&
      (await this.authz.check(
        principal,
        'platform',
        PLATFORM_ID,
        'use_signals',
      ));
    if (!allowed) throw notFound('signal_not_found');
  }

  private filter(
    owner: string,
    query: TradesQuery,
  ): Prisma.JournalTradeWhereInput {
    const text = query.q
      ? { contains: query.q, mode: 'insensitive' as const }
      : undefined;
    const range = {
      ...(query.from ? { gte: query.from } : {}),
      ...(query.to ? { lt: query.to } : {}),
    };
    return {
      account: { owner },
      accountId: query.account,
      status: query.status,
      side: query.side,
      source: query.source,
      symbol: query.symbol,
      ...(query.tag ? { tags: { has: query.tag } } : {}),
      ...(query.from || query.to ? { entryAt: range } : {}),
      ...outcomeFilter(query.outcome),
      ...(text && query.q
        ? {
            OR: [{ symbol: text }, { notes: text }, { tags: { has: query.q } }],
          }
        : {}),
    };
  }

  private async owned(owner: string, id: string): Promise<TradeRow> {
    const row = await this.prisma.journalTrade.findFirst({
      where: { id, account: { owner } },
      include: tradeInclude,
    });
    if (!row) throw notFound('trade_not_found');
    return row;
  }
}
