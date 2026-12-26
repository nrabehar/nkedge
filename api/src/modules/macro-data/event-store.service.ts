import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import type { CalendarEvent } from '#/macro-sources';
import { planEvent, type StoredEvent } from './record-plans';

const STORED_FIELDS = {
  id: true,
  externalId: true,
  title: true,
  code: true,
  subject: true,
  importance: true,
  scheduledAt: true,
  period: true,
  unit: true,
  actual: true,
  forecast: true,
  previous: true,
  firstActual: true,
  actualAt: true,
  consensus: true,
  consensusAt: true,
} as const;

export interface UpcomingEvent {
  scheduledAt: Date;
  importance: number;
  actual: number | null;
}

@Injectable()
export class EventStore {
  constructor(private readonly prisma: PrismaService) {}

  async save(
    sourceId: string,
    events: readonly CalendarEvent[],
    now: Date,
  ): Promise<string[]> {
    if (events.length === 0) return [];
    const rows = await this.prisma.macroEvent.findMany({
      where: {
        sourceId,
        externalId: { in: events.map((event) => event.externalId) },
      },
      select: STORED_FIELDS,
    });
    const stored = new Map(rows.map((row) => [row.externalId, row] as const));
    const changed: string[] = [];
    for (const event of events) {
      const current = stored.get(event.externalId);
      const next = planEvent(current, event, now);
      if (!next) continue;
      changed.push(await this.write(sourceId, event.externalId, current, next));
    }
    return changed;
  }

  async around(
    sourceId: string,
    from: Date,
    to: Date,
    minImportance: number,
  ): Promise<UpcomingEvent[]> {
    return this.prisma.macroEvent.findMany({
      where: {
        sourceId,
        scheduledAt: { gte: from, lte: to },
        importance: { gte: minImportance },
      },
      select: { scheduledAt: true, importance: true, actual: true },
    });
  }

  private async write(
    sourceId: string,
    externalId: string,
    current: (StoredEvent & { id: string }) | undefined,
    next: StoredEvent,
  ): Promise<string> {
    if (current) {
      await this.prisma.macroEvent.update({
        where: { id: current.id },
        data: next,
      });
      return current.id;
    }
    const created = await this.prisma.macroEvent.create({
      data: { ...next, sourceId, externalId },
      select: { id: true },
    });
    return created.id;
  }
}
