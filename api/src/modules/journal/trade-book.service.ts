import { Injectable } from '@nestjs/common';

import { badRequest, notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import { Prisma } from '$prisma/client';
import { exitFacts, numberOrNull, tradeInclude } from './journal-views';
import type { TradeRow } from './journal-views';
import { MarketPrices } from './market-prices.service';
import { impliedRisk, profit, riskMoney, sideOf, totalsOf } from './trade-math';

export interface NewExit {
  at: Date;
  price: number;
  size?: number | undefined;
  reason: string;
  estimated: boolean;
  result?: number | null | undefined;
}

const GIVEN_RESULTS: ReadonlySet<string> = new Set(['import', 'chart']);

const termsOf = (row: TradeRow) => ({
  side: sideOf(row.side),
  size: row.size.toNumber(),
  contractSize: row.contractSize.toNumber(),
  entryPrice: row.entryPrice.toNumber(),
});

const lockTrade = async (
  tx: Prisma.TransactionClient,
  id: string,
): Promise<TradeRow> => {
  await tx.$queryRaw`SELECT 1 FROM "journal"."trades" WHERE "id" = ${id}::uuid FOR UPDATE`;
  const row = await tx.journalTrade.findUnique({
    where: { id },
    include: tradeInclude,
  });
  if (!row) throw notFound('trade_not_found');
  return row;
};

const settle = async (
  tx: Prisma.TransactionClient,
  id: string,
): Promise<TradeRow> => {
  const row = await tx.journalTrade.findUniqueOrThrow({
    where: { id },
    include: tradeInclude,
  });
  const totals = totalsOf(
    row.size.toNumber(),
    row.exits.map(exitFacts),
    row.fees.toNumber(),
  );
  return tx.journalTrade.update({
    where: { id },
    data: {
      status: totals.status,
      exitAt: totals.exitAt,
      exitPrice: totals.exitPrice,
      exitReason: totals.exitReason,
      estimated: totals.estimated,
      result: totals.result,
    },
    include: tradeInclude,
  });
};

@Injectable()
export class TradeBook {
  constructor(
    private readonly prisma: PrismaService,
    private readonly prices: MarketPrices,
  ) {}

  async rateAt(row: TradeRow, at: Date): Promise<number | null> {
    const fixed = numberOrNull(row.fixedRate);
    if (fixed !== null) return fixed;
    const rate = await this.prices.rate(
      row.quoteCurrency,
      row.account.currency,
      at,
    );
    return rate?.value ?? null;
  }

  async addExit(
    id: string,
    exit: NewExit,
    changes: Prisma.JournalTradeUpdateInput = {},
  ): Promise<TradeRow> {
    const before = await this.read(id);
    const rate = await this.rateAt(before, exit.at);
    return this.prisma.$transaction(async (tx) => {
      const row = await lockTrade(tx, id);
      if (row.status === 'closed') throw badRequest('trade_already_closed');
      if (exit.at < row.entryAt) throw badRequest('exit_before_entry');
      const { remaining } = totalsOf(
        row.size.toNumber(),
        row.exits.map(exitFacts),
        0,
      );
      const size = exit.size ?? remaining;
      if (size > remaining * (1 + 1e-9)) throw badRequest('exit_too_large');
      await tx.journalExit.create({
        data: {
          tradeId: id,
          at: exit.at,
          price: exit.price,
          size,
          reason: exit.reason,
          estimated: exit.estimated,
          rate,
          result: exit.result ?? profit(termsOf(row), size, exit.price, rate),
        },
      });
      await tx.journalTrade.update({
        where: { id },
        data: { touched: Prisma.DbNull, ...changes },
      });
      return settle(tx, id);
    });
  }

  async changeExit(
    id: string,
    exitId: string,
    patch: {
      at?: Date | undefined;
      price?: number | undefined;
      size?: number | undefined;
      result?: number | null | undefined;
    },
  ): Promise<TradeRow> {
    const before = await this.read(id);
    const known = before.exits.find((exit) => exit.id === exitId);
    if (!known) throw notFound('exit_not_found');
    const at = patch.at ?? known.at;
    if (at < before.entryAt) throw badRequest('exit_before_entry');
    const rate = await this.rateAt(before, at);
    return this.prisma.$transaction(async (tx) => {
      const row = await lockTrade(tx, id);
      const price = patch.price ?? known.price.toNumber();
      const size = patch.size ?? known.size.toNumber();
      const others = row.exits
        .filter((exit) => exit.id !== exitId)
        .reduce((sum, exit) => sum + exit.size.toNumber(), 0);
      if (others + size > row.size.toNumber() * (1 + 1e-9)) {
        throw badRequest('exit_too_large');
      }
      await tx.journalExit.update({
        where: { id: exitId },
        data: {
          at,
          price,
          size,
          rate,
          estimated: false,
          result: patch.result ?? profit(termsOf(row), size, price, rate),
        },
      });
      return settle(tx, id);
    });
  }

  async removeExit(id: string, exitId: string): Promise<TradeRow> {
    return this.prisma.$transaction(async (tx) => {
      const row = await lockTrade(tx, id);
      const known = row.exits.find((exit) => exit.id === exitId);
      if (!known) throw notFound('exit_not_found');
      await tx.journalExit.delete({ where: { id: exitId } });
      await tx.journalTrade.update({
        where: { id },
        data: {
          levelsAt: new Date(),
          checkedTo: null,
          ...(known.estimated ? { follow: false } : {}),
        },
      });
      return settle(tx, id);
    });
  }

  async keepOpen(id: string): Promise<TradeRow> {
    return this.prisma.$transaction(async (tx) => {
      await lockTrade(tx, id);
      await tx.journalTrade.update({
        where: { id },
        data: { touched: Prisma.DbNull, follow: false },
      });
      return settle(tx, id);
    });
  }

  async recompute(id: string): Promise<TradeRow> {
    const row = await this.read(id);
    const entryRate = await this.rateAt(row, row.entryAt);
    const rates = await Promise.all(
      row.exits.map((exit) => this.rateAt(row, exit.at)),
    );
    const terms = termsOf(row);
    const given = GIVEN_RESULTS.has(row.source);
    const stop = numberOrNull(row.initialStop);
    await this.prisma.$transaction([
      this.prisma.journalTrade.update({
        where: { id },
        data: {
          riskMoney:
            (given
              ? impliedRisk(terms, stop, row.exits.map(exitFacts))
              : null) ?? riskMoney(terms, stop, entryRate),
        },
      }),
      ...(given ? [] : row.exits).map((exit, index) => {
        const rate = rates[index] ?? null;
        return this.prisma.journalExit.update({
          where: { id: exit.id },
          data: {
            rate,
            result: profit(
              terms,
              exit.size.toNumber(),
              exit.price.toNumber(),
              rate,
            ),
          },
        });
      }),
    ]);
    return this.settle(id);
  }

  settle(id: string): Promise<TradeRow> {
    return this.prisma.$transaction((tx) => settle(tx, id));
  }

  private async read(id: string): Promise<TradeRow> {
    const row = await this.prisma.journalTrade.findUnique({
      where: { id },
      include: tradeInclude,
    });
    if (!row) throw notFound('trade_not_found');
    return row;
  }
}
