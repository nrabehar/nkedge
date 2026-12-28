import { createHash } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { AuthzService } from '@core/authz';
import { PrismaService } from '@core/database';
import { ownerOf, type Owner, type Principal } from '@core/principal';
import type { JournalAccount } from '$prisma/client';
import { symbolCurrency } from './currencies';
import type {
  ChartSync,
  ChartTrade,
  ImportedTrade,
  ImportRequest,
} from './journal.schemas';
import type { AccountView, ImportOutcome } from './journal.types';
import { JournalAccounts } from './journal-accounts.service';
import { MarketOutlook } from './market-outlook.service';
import { matchSymbol } from './symbol-match';
import { TradeBook } from './trade-book.service';
import { levelsProblem } from './trade-math';

const CHART_ORIGIN = 'chart';
const CHART_ACCOUNT = 'Chart practice';

export const fingerprintOf = (trade: ImportedTrade): string =>
  trade.externalId ??
  createHash('sha256')
    .update(
      [
        trade.symbol,
        trade.side,
        trade.size,
        trade.entryAt.toISOString(),
        trade.entryPrice,
        trade.exitAt?.toISOString() ?? '',
      ].join('|'),
    )
    .digest('hex')
    .slice(0, 32);

const saneLevels = (trade: ImportedTrade) =>
  levelsProblem(trade.side, trade.stop, trade.target)
    ? { stop: null, target: null }
    : { stop: trade.stop, target: trade.target };

@Injectable()
export class JournalIntake {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
    private readonly accounts: JournalAccounts,
    private readonly outlook: MarketOutlook,
    private readonly book: TradeBook,
  ) {}

  async import(
    principal: Principal,
    { accountId, dryRun, trades }: ImportRequest,
  ): Promise<ImportOutcome> {
    const account = await this.accounts.owned(
      ownerOf(principal).owner,
      accountId,
    );
    const instruments = await this.instruments(principal);
    const names = [...instruments.keys()];
    const stored = await this.prisma.journalTrade.findMany({
      where: { accountId, externalId: { in: trades.map(fingerprintOf) } },
      select: { externalId: true },
    });
    const seen = new Set(stored.map((row) => row.externalId));
    const outcome: ImportOutcome = { created: 0, duplicates: 0, rows: [] };
    for (const trade of trades) {
      const externalId = fingerprintOf(trade);
      const symbol = matchSymbol(trade.symbol, names) ?? null;
      const duplicate = seen.has(externalId);
      seen.add(externalId);
      outcome.rows.push({
        status: duplicate ? 'duplicate' : 'new',
        instrument: symbol,
      });
      if (duplicate) {
        outcome.duplicates += 1;
        continue;
      }
      outcome.created += 1;
      if (dryRun) continue;
      await this.store(account, trade, externalId, symbol, instruments);
    }
    return outcome;
  }

  async syncChart(owner: Owner, body: ChartSync): Promise<AccountView> {
    const account = await this.chartAccount(owner, body);
    const known = await this.prisma.instrument.findMany({
      where: { id: { in: body.trades.map((trade) => trade.instrumentId) } },
      select: { id: true },
    });
    const instruments = new Set(known.map((row) => row.id));
    for (const trade of body.trades) {
      await this.storeChart(
        account,
        trade,
        instruments.has(trade.instrumentId) ? trade.instrumentId : null,
      );
    }
    return this.accounts.view(account);
  }

  private async store(
    account: JournalAccount,
    trade: ImportedTrade,
    externalId: string,
    symbol: string | null,
    instruments: ReadonlyMap<string, string>,
  ): Promise<void> {
    const { profit, exitAt, exitPrice, ...fields } = trade;
    const levels = saneLevels(trade);
    const quoteCurrency =
      (symbol ? await this.outlook.quoteCurrency(symbol) : null) ??
      symbolCurrency(trade.symbol) ??
      account.currency;
    const row = await this.prisma.journalTrade.create({
      data: {
        ...fields,
        ...levels,
        initialStop: levels.stop,
        accountId: account.id,
        instrumentId: instruments.get(symbol ?? '') ?? null,
        symbol: symbol ?? trade.symbol,
        quoteCurrency,
        levelsAt: trade.entryAt,
        source: 'import',
        externalId,
      },
    });
    if (exitAt && exitPrice !== undefined) {
      await this.book.addExit(row.id, {
        at: exitAt < trade.entryAt ? trade.entryAt : exitAt,
        price: exitPrice,
        reason: 'manual',
        estimated: false,
        result: profit,
      });
    }
    await this.book.recompute(row.id);
  }

  private async chartAccount(
    owner: Owner,
    { currency, startingBalance }: ChartSync,
  ): Promise<JournalAccount> {
    const found = await this.prisma.journalAccount.findFirst({
      where: { owner: owner.owner, origin: CHART_ORIGIN },
    });
    if (!found) {
      return this.prisma.journalAccount.create({
        data: {
          ...owner,
          name: CHART_ACCOUNT,
          kind: 'practice',
          origin: CHART_ORIGIN,
          currency,
          startingBalance,
        },
      });
    }
    return this.prisma.journalAccount.update({
      where: { id: found.id },
      data: { currency, startingBalance },
    });
  }

  private async storeChart(
    account: JournalAccount,
    trade: ChartTrade,
    instrumentId: string | null,
  ): Promise<void> {
    const { exit, externalId, stop, target, fees, ...fields } = trade;
    const row = await this.prisma.journalTrade.upsert({
      where: {
        accountId_externalId: { accountId: account.id, externalId },
      },
      create: {
        ...fields,
        instrumentId,
        accountId: account.id,
        externalId,
        stop,
        target,
        initialStop: stop,
        fees,
        quoteCurrency: account.currency,
        fixedRate: 1,
        levelsAt: trade.entryAt,
        follow: false,
        source: CHART_ORIGIN,
      },
      update: { stop, target, fees },
      select: { id: true, status: true, riskMoney: true },
    });
    if (row.riskMoney === null) await this.book.recompute(row.id);
    if (!exit) return;
    if (row.status === 'closed') {
      await this.book.settle(row.id);
      return;
    }
    await this.book.addExit(row.id, {
      at: exit.at < trade.entryAt ? trade.entryAt : exit.at,
      price: exit.price,
      reason: exit.reason,
      estimated: false,
      result: exit.result,
    });
  }

  private async instruments(
    principal: Principal,
  ): Promise<Map<string, string>> {
    const rows = await this.prisma.instrument.findMany({
      where: { source: { enabled: true } },
      select: { id: true, symbol: true },
      orderBy: { createdAt: 'desc' },
    });
    const visible = await this.authz.filter(
      principal,
      'instrument',
      rows.map((row) => row.id),
      'view',
    );
    return new Map(
      rows
        .filter((row) => visible.has(row.id))
        .map((row) => [row.symbol, row.id]),
    );
  }
}
