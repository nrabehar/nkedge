import { Injectable } from '@nestjs/common';

import { conflict, notFound } from '@common/errors/api.errors';
import { isUniqueViolation, PrismaService } from '@core/database';
import type { Owner } from '@core/principal';
import type { JournalAccount } from '$prisma/client';
import type { AccountView } from './journal.types';
import type { CreateAccount, UpdateAccount } from './journal.schemas';

interface Totals {
  accountId: string;
  result: number;
  open: number;
  closed: number;
  unknown: number;
}

const NO_TOTALS = { result: 0, open: 0, closed: 0, unknown: 0 };

const nameTaken = (error: unknown): never => {
  throw isUniqueViolation(error) ? conflict('account_name_taken') : error;
};

@Injectable()
export class JournalAccounts {
  constructor(private readonly prisma: PrismaService) {}

  async list(owner: string): Promise<AccountView[]> {
    const rows = await this.prisma.journalAccount.findMany({
      where: { owner },
      orderBy: [{ archived: 'asc' }, { createdAt: 'asc' }],
    });
    return this.views(rows);
  }

  async create(owner: Owner, body: CreateAccount): Promise<AccountView> {
    const row = await this.prisma.journalAccount
      .create({ data: { ...owner, ...body } })
      .catch(nameTaken);
    return this.view(row);
  }

  async update(
    owner: string,
    id: string,
    { currency, ...body }: UpdateAccount,
  ): Promise<AccountView> {
    const current = await this.owned(owner, id);
    const changesCurrency =
      currency !== undefined && currency !== current.currency;
    if (changesCurrency) {
      const trades = await this.prisma.journalTrade.count({
        where: { accountId: id },
      });
      if (trades > 0) throw conflict('account_currency_in_use');
    }
    const row = await this.prisma.journalAccount
      .update({
        where: { id },
        data: { ...body, ...(changesCurrency ? { currency } : {}) },
      })
      .catch(nameTaken);
    return this.view(row);
  }

  async remove(owner: string, id: string): Promise<void> {
    await this.owned(owner, id);
    await this.prisma.journalAccount.delete({ where: { id } });
  }

  async owned(owner: string, id: string): Promise<JournalAccount> {
    const row = await this.prisma.journalAccount.findFirst({
      where: { id, owner },
    });
    if (!row) throw notFound('account_not_found');
    return row;
  }

  async view(row: JournalAccount): Promise<AccountView> {
    const [view] = await this.views([row]);
    if (!view) throw notFound('account_not_found');
    return view;
  }

  private async views(rows: JournalAccount[]): Promise<AccountView[]> {
    const ids = rows.map((row) => row.id);
    const totals = await this.prisma.$queryRaw<Totals[]>`
      SELECT "account_id"::text AS "accountId",
        coalesce(sum("result"), 0)::float8 AS "result",
        (count(*) FILTER (WHERE "status" = 'open'))::int AS "open",
        (count(*) FILTER (WHERE "status" = 'closed'))::int AS "closed",
        (count(*) FILTER (WHERE "result" IS NULL))::int AS "unknown"
      FROM "journal"."trades"
      WHERE "account_id" = ANY(${ids}::uuid[])
      GROUP BY "account_id"`;
    const byAccount = new Map(totals.map((row) => [row.accountId, row]));
    return rows.map((row) => {
      const total = byAccount.get(row.id) ?? NO_TOTALS;
      const startingBalance = row.startingBalance.toNumber();
      return {
        id: row.id,
        name: row.name,
        kind: row.kind,
        currency: row.currency,
        startingBalance,
        origin: row.origin,
        archived: row.archived,
        balance: startingBalance + total.result,
        openTrades: total.open,
        closedTrades: total.closed,
        unknownResults: total.unknown,
        createdAt: row.createdAt.toISOString(),
      };
    });
  }
}
