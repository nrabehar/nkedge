import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { Prisma } from '$prisma/client';
import { PrismaService } from '@core/database';
import { REDIS_CLIENT } from '@core/redis';
import {
  readFundamentalVerdict,
  type FundamentalVerdict,
} from './fundamental-gate';
import type { SignalSide } from './replay';
import type {
  NewSignal,
  SignalChange,
  SignalFacts,
  StoredSignal,
} from './reconcile';
import {
  encodeSignalEvent,
  SIGNAL_EVENTS_CHANNEL,
  type SignalEvent,
} from './signal-events';
import {
  ACTIVE_STATES,
  SIGNAL_STATES,
  type SignalState,
} from './signal-states';

interface DecimalLike {
  toNumber(): number;
}

interface SignalRow {
  id: string;
  side: string;
  label: string;
  state: string;
  signaledAt: Date;
  orderPrice: DecimalLike | null;
  entryAt: Date | null;
  entryPrice: DecimalLike | null;
  stop: DecimalLike | null;
  target: DecimalLike | null;
  exitAt: Date | null;
  exitPrice: DecimalLike | null;
  exitReason: string | null;
  resultPercent: DecimalLike | null;
}

const number = (value: DecimalLike | null): number | undefined =>
  value === null ? undefined : value.toNumber();

const time = (value: Date | null): number | undefined => value?.getTime();

const stateOf = (text: string): SignalState =>
  SIGNAL_STATES.find((state) => state === text) ?? 'abandoned';

const sideOf = (text: string): SignalSide =>
  text === 'short' ? 'short' : 'long';

const toStored = (row: SignalRow): StoredSignal => ({
  id: row.id,
  side: sideOf(row.side),
  label: row.label,
  state: stateOf(row.state),
  signaledAt: row.signaledAt.getTime(),
  orderPrice: number(row.orderPrice),
  entryAt: time(row.entryAt),
  entryPrice: number(row.entryPrice),
  stop: number(row.stop),
  target: number(row.target),
  exitAt: time(row.exitAt),
  exitPrice: number(row.exitPrice),
  exitReason: row.exitReason ?? undefined,
  resultPercent: number(row.resultPercent),
});

const date = (value: number | undefined): Date | null =>
  value === undefined ? null : new Date(value);

const columns = (facts: SignalFacts) => ({
  state: facts.state,
  orderPrice: facts.orderPrice ?? null,
  entryAt: date(facts.entryAt),
  entryPrice: facts.entryPrice ?? null,
  stop: facts.stop ?? null,
  target: facts.target ?? null,
  exitAt: date(facts.exitAt),
  exitPrice: facts.exitPrice ?? null,
  exitReason: facts.exitReason ?? null,
  resultPercent: facts.resultPercent ?? null,
});

export type SignalJudge = (signal: NewSignal) => FundamentalVerdict | null;

const created = (
  trackId: string,
  signal: NewSignal,
  published: boolean,
  verdict: FundamentalVerdict | null,
) => ({
  trackId,
  side: signal.side,
  label: signal.label,
  late: signal.late,
  published: published && !(verdict?.blocked ?? false),
  fundamentals: verdict ? { ...verdict } : Prisma.DbNull,
  signaledAt: new Date(signal.signaledAt),
  ...columns(signal),
});

@Injectable()
export class SignalStore {
  private readonly logger = new Logger(SignalStore.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async comparable(
    trackId: string,
    trustedFrom: number,
  ): Promise<StoredSignal[]> {
    const since = new Date(trustedFrom);
    const rows = await this.prisma.signal.findMany({
      where: {
        trackId,
        OR: [
          { state: { in: [...ACTIVE_STATES] } },
          { exitAt: { gte: since } },
          { state: 'withdrawn', entryAt: { gte: since } },
        ],
      },
      orderBy: { signaledAt: 'asc' },
    });
    return rows.map(toStored);
  }

  async apply(
    trackId: string,
    changes: readonly SignalChange[],
    published: boolean,
    now: Date,
    judge: SignalJudge = () => null,
  ): Promise<void> {
    if (changes.length === 0) return;
    const ids = await this.prisma.$transaction(async (tx) => {
      const touched: string[] = [];
      for (const change of changes) {
        if (change.kind === 'create') {
          const { signal } = change;
          const row = await tx.signal.upsert({
            where: {
              trackId_side_label_signaledAt: {
                trackId,
                side: signal.side,
                label: signal.label,
                signaledAt: new Date(signal.signaledAt),
              },
            },
            create: created(trackId, signal, published, judge(signal)),
            update: { ...columns(signal), revisedAt: now },
            select: { id: true },
          });
          touched.push(row.id);
          continue;
        }
        await tx.signal.update({
          where: { id: change.id },
          data: {
            ...columns(change.facts),
            ...(change.revised ? { revisedAt: now } : {}),
          },
        });
        touched.push(change.id);
      }
      return touched;
    });
    await this.announce(ids.map((id) => ({ kind: 'signal', id })));
  }

  async abandon(trackId: string, now: Date): Promise<void> {
    const rows = await this.prisma.signal.findMany({
      where: { trackId, state: { in: [...ACTIVE_STATES] } },
      select: { id: true, state: true },
    });
    if (rows.length === 0) return;
    await this.prisma.$transaction([
      this.prisma.signal.updateMany({
        where: { trackId, state: 'pending' },
        data: { state: 'cancelled', revisedAt: now },
      }),
      this.prisma.signal.updateMany({
        where: { trackId, state: 'open' },
        data: { state: 'abandoned', revisedAt: now },
      }),
    ]);
    await this.announce(rows.map((row) => ({ kind: 'signal', id: row.id })));
  }

  async closedResults(trackId: string, since: Date): Promise<number[]> {
    const rows = await this.prisma.signal.findMany({
      where: { trackId, state: 'closed', entryAt: { gte: since } },
      orderBy: { exitAt: 'asc' },
      select: { resultPercent: true, fundamentals: true },
    });
    return rows
      .filter((row) => !readFundamentalVerdict(row.fundamentals)?.blocked)
      .flatMap((row) => number(row.resultPercent) ?? []);
  }

  async announce(events: readonly SignalEvent[]): Promise<void> {
    for (const event of events) {
      await this.redis
        .publish(SIGNAL_EVENTS_CHANNEL, encodeSignalEvent(event))
        .catch((error: unknown) => {
          this.logger.warn(`event not published: ${String(error)}`);
        });
    }
  }
}
