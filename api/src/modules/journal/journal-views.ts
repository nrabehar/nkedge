import { z } from 'zod';

import type { Prisma } from '$prisma/client';
import type { ExitView, TouchedView, TradeView } from './journal.types';
import { sideOf, totalsOf } from './trade-math';

interface DecimalLike {
  toNumber(): number;
}

export const numberOrNull = (value: DecimalLike | null): number | null =>
  value === null ? null : value.toNumber();

const touchedSchema = z.object({
  reason: z.enum(['stop', 'target', 'signal']),
  price: z.number(),
  at: z.string(),
});

const readTouched = (value: unknown): TouchedView | null => {
  const parsed = touchedSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

export const tradeInclude = {
  account: { select: { currency: true, owner: true } },
  exits: { orderBy: { at: 'asc' } },
  signal: {
    select: {
      id: true,
      state: true,
      track: {
        select: { resolution: true, model: { select: { name: true } } },
      },
    },
  },
} satisfies Prisma.JournalTradeInclude;

export type TradeRow = Prisma.JournalTradeGetPayload<{
  include: typeof tradeInclude;
}>;

const exitView = (exit: TradeRow['exits'][number]): ExitView => ({
  id: exit.id,
  at: exit.at.toISOString(),
  size: exit.size.toNumber(),
  price: exit.price.toNumber(),
  reason: exit.reason,
  estimated: exit.estimated,
  rate: numberOrNull(exit.rate),
  result: numberOrNull(exit.result),
});

export const exitFacts = (exit: TradeRow['exits'][number]) => ({
  at: exit.at,
  size: exit.size.toNumber(),
  price: exit.price.toNumber(),
  reason: exit.reason,
  estimated: exit.estimated,
  result: numberOrNull(exit.result),
});

export const tradeView = (row: TradeRow): TradeView => {
  const size = row.size.toNumber();
  return {
    id: row.id,
    accountId: row.accountId,
    currency: row.account.currency,
    instrumentId: row.instrumentId,
    symbol: row.symbol,
    side: sideOf(row.side),
    size,
    remaining: totalsOf(size, row.exits.map(exitFacts), 0).remaining,
    contractSize: row.contractSize.toNumber(),
    quoteCurrency: row.quoteCurrency,
    fixedRate: numberOrNull(row.fixedRate),
    entryAt: row.entryAt.toISOString(),
    entryPrice: row.entryPrice.toNumber(),
    initialStop: numberOrNull(row.initialStop),
    stop: numberOrNull(row.stop),
    target: numberOrNull(row.target),
    follow: row.follow,
    touched: readTouched(row.touched),
    fees: row.fees.toNumber(),
    riskMoney: numberOrNull(row.riskMoney),
    status: row.status,
    exitAt: row.exitAt?.toISOString() ?? null,
    exitPrice: numberOrNull(row.exitPrice),
    exitReason: row.exitReason,
    result: numberOrNull(row.result),
    estimated: row.estimated,
    notes: row.notes,
    tags: row.tags,
    source: row.source,
    signal: row.signal && {
      id: row.signal.id,
      model: row.signal.track.model.name,
      resolution: row.signal.track.resolution,
      state: row.signal.state,
    },
    exits: row.exits.map(exitView),
  };
};
