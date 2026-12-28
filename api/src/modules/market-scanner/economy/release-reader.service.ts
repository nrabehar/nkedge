import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import { withoutDoubles, type EventRow } from './calendar-entries';

const DAY_MS = 86_400_000;
const ORDER_TTL_MS = DAY_MS;
const PROBE_DAYS = { from: 395, to: 365 };

const fields = {
  id: true,
  sourceId: true,
  title: true,
  subject: true,
  importance: true,
  scheduledAt: true,
  period: true,
  unit: true,
  actual: true,
  firstActual: true,
  forecast: true,
  consensus: true,
  previous: true,
} as const;

export interface ReleaseFilter {
  from: Date;
  to: Date;
  subjects?: readonly string[];
  minImportance: number;
}

@Injectable()
export class ReleaseReader {
  private order?: { at: number; ids: string[] };

  constructor(private readonly prisma: PrismaService) {}

  async between(filter: ReleaseFilter): Promise<EventRow[]> {
    const [rows, order] = await Promise.all([
      this.prisma.macroEvent.findMany({
        where: {
          scheduledAt: { gte: filter.from, lt: filter.to },
          importance: { gte: filter.minImportance },
          ...(filter.subjects ? { subject: { in: [...filter.subjects] } } : {}),
          source: { enabled: true },
        },
        select: fields,
        orderBy: { scheduledAt: 'asc' },
      }),
      this.sourceOrder(),
    ]);
    return withoutDoubles(rows, order);
  }

  async one(id: string): Promise<EventRow | null> {
    return this.prisma.macroEvent.findUnique({ where: { id }, select: fields });
  }

  async past(release: EventRow, count: number): Promise<EventRow[]> {
    return this.prisma.macroEvent.findMany({
      where: {
        sourceId: release.sourceId,
        subject: release.subject,
        title: release.title,
        scheduledAt: { lt: new Date() },
        id: { not: release.id },
      },
      select: fields,
      orderBy: { scheduledAt: 'desc' },
      take: count,
    });
  }

  private async sourceOrder(): Promise<string[]> {
    if (this.order && Date.now() - this.order.at < ORDER_TTL_MS)
      return this.order.ids;
    const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
    const rows = await this.prisma.macroEvent.groupBy({
      by: ['sourceId'],
      where: {
        scheduledAt: {
          gte: daysAgo(PROBE_DAYS.from),
          lt: daysAgo(PROBE_DAYS.to),
        },
      },
      _count: { _all: true },
    });
    const ids = rows
      .toSorted((a, b) => b._count._all - a._count._all)
      .map((row) => row.sourceId);
    this.order = { at: Date.now(), ids };
    return ids;
  }
}
