import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import type { Prisma } from '$prisma/client';
import { AlertBook } from './alert-book.service';
import { AlertFirer } from './alert-firer.service';
import type { AlertFor } from './watched-alert';
import {
  chartLink,
  fillMessage,
  percentText,
  priceText,
  timeText,
} from './wording';

const EVERY_MS = 3000;
const OVERLAP_MS = 60_000;
const LOOK_BACK_MS = 86_400_000;
const LIMIT = 500;

const INCLUDE = {
  track: {
    include: {
      model: { select: { name: true } },
      instrument: { select: { symbol: true } },
    },
  },
} as const;

type SignalRow = Prisma.SignalGetPayload<{ include: typeof INCLUDE }>;
type SignalEvent = 'new' | 'closed';

const EXIT_TEXT: Readonly<Record<string, string>> = {
  signal: 'Exit signal',
  stop: 'Stop hit',
  target: 'Target hit',
  trail: 'Trailing stop hit',
  reverse: 'Reversed',
  time: 'Time exit',
  halt: 'Halted',
};

const sideText = (side: string): string => (side === 'long' ? 'Buy' : 'Sell');

const newText = (row: SignalRow): string => {
  const parts = [
    [
      row.state === 'pending' ? 'Order' : 'Entry',
      row.entryPrice ?? row.orderPrice,
    ],
    ['stop', row.stop],
    ['target', row.target],
  ] as const;
  const levels = parts
    .flatMap(([name, value]) =>
      value ? [`${name} ${priceText(value.toNumber())}`] : [],
    )
    .join(', ');
  const late = row.late ? ' Published late, after its bar had closed.' : '';
  return `${levels || 'No price level given'}. Model: ${row.track.model.name}.${late}`;
};

const closedText = (row: SignalRow): string => {
  const reason = EXIT_TEXT[row.exitReason ?? ''] ?? 'Closed';
  const price = row.exitPrice
    ? ` at ${priceText(row.exitPrice.toNumber())}`
    : '';
  const result = row.resultPercent?.toNumber();
  const outcome =
    result === undefined
      ? ''
      : ` Result ${result > 0 ? '+' : ''}${percentText(result)}.`;
  return `${reason}${price}.${outcome} Model: ${row.track.model.name}.`;
};

@Injectable()
export class SignalWatch {
  private ranAt = 0;
  private seenTo = 0;
  private readonly told = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: AlertBook,
    private readonly firer: AlertFirer,
  ) {}

  async run(now: number): Promise<void> {
    if (now - this.ranAt < EVERY_MS) return;
    this.ranAt = now;
    const alerts = this.alerts.of('signal');
    if (alerts.length === 0) {
      this.seenTo = 0;
      return;
    }
    const floor = Math.max(
      Math.min(...alerts.map((alert) => alert.since)),
      now - LOOK_BACK_MS,
    );
    const rows = await this.prisma.signal.findMany({
      where: {
        published: true,
        updatedAt: {
          gte: new Date(Math.max(floor, this.seenTo - OVERLAP_MS)),
        },
      },
      include: INCLUDE,
      orderBy: { updatedAt: 'asc' },
      take: LIMIT,
    });
    for (const row of rows) {
      for (const alert of alerts) await this.tell(alert, row, now);
    }
    const last = rows.at(-1)?.updatedAt.getTime();
    this.seenTo = Math.max(this.seenTo, last ?? floor);
    for (const [key, at] of this.told) {
      if (now - at > LOOK_BACK_MS) this.told.delete(key);
    }
  }

  forget(): void {
    this.seenTo = 0;
    this.told.clear();
  }

  private async tell(
    alert: AlertFor<'signal'>,
    row: SignalRow,
    now: number,
  ): Promise<void> {
    const { condition } = alert;
    const { instrumentId, resolution } = row.track;
    if (alert.instrumentId && alert.instrumentId !== instrumentId) return;
    if (alert.resolution && alert.resolution !== resolution) return;
    if (condition.side !== 'any' && condition.side !== row.side) return;
    const events: SignalEvent[] = [];
    if (row.createdAt.getTime() >= alert.since) events.push('new');
    if (row.state === 'closed' && (row.exitAt?.getTime() ?? 0) >= alert.since) {
      events.push('closed');
    }
    for (const event of events) {
      if (condition.events !== 'both' && condition.events !== event) continue;
      const memory = `${alert.id}:${alert.revision.toString()}:${row.id}:${event}`;
      if (this.told.has(memory)) continue;
      this.told.set(memory, now);
      await this.send(alert, row, event);
    }
  }

  private send(
    alert: AlertFor<'signal'>,
    row: SignalRow,
    event: SignalEvent,
  ): Promise<boolean> {
    const { symbol } = row.track.instrument;
    const { instrumentId, resolution } = row.track;
    const side = sideText(row.side);
    const text = event === 'new' ? newText(row) : closedText(row);
    const head = event === 'new' ? `${side} signal` : `${side} signal closed`;
    return this.firer.fire(
      alert,
      {
        type: 'signal',
        title: `${head}: ${symbol} ${resolution}`,
        body:
          fillMessage(alert.message, {
            name: alert.name,
            symbol,
            interval: resolution,
            time: timeText(row.signaledAt.getTime()),
            text,
          }) || text,
        link: chartLink(instrumentId, resolution),
        key: `signal:${row.id}:${event}`,
        state: {},
      },
      instrumentId,
    );
  }
}
