import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import {
  documentView,
  eventView,
  latestObservation,
  observationView,
  seriesView,
} from './macro-views';
import type {
  DocumentsQuery,
  EventsQuery,
  ObservationsQuery,
  SeriesQuery,
} from './macro.schemas';
import type {
  DocumentView,
  EventView,
  ObservationView,
  SeriesView,
} from './macro.types';

const sourceName = { select: { name: true } } as const;

const subjectFilter = (subjects: string[] | undefined) =>
  subjects && subjects.length > 0 ? { subject: { in: subjects } } : {};

@Injectable()
export class MacroReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async events(query: EventsQuery): Promise<EventView[]> {
    const rows = await this.prisma.macroEvent.findMany({
      where: {
        ...subjectFilter(query.subjects),
        scheduledAt: { gte: query.from, lt: query.to },
        importance: { gte: query.minImportance },
        source: { enabled: true },
      },
      include: { source: sourceName },
      orderBy: [{ scheduledAt: 'asc' }, { importance: 'desc' }],
      take: query.limit,
    });
    return rows.map(eventView);
  }

  async series(query: SeriesQuery): Promise<SeriesView[]> {
    const rows = await this.prisma.macroSeries.findMany({
      where: {
        ...subjectFilter(query.subjects),
        ...(query.kind ? { kind: query.kind } : {}),
        enabled: true,
        source: { enabled: true },
      },
      include: latestObservation,
      orderBy: [{ subject: 'asc' }, { kind: 'asc' }, { name: 'asc' }],
    });
    return rows.map(seriesView);
  }

  async observations(
    seriesId: string,
    query: ObservationsQuery,
  ): Promise<ObservationView[]> {
    const exists = await this.prisma.macroSeries.count({
      where: { id: seriesId },
    });
    if (exists === 0) throw notFound('macro_series_not_found');
    const rows = await this.prisma.macroObservation.findMany({
      where: {
        seriesId,
        period: {
          ...(query.from ? { gte: query.from } : {}),
          ...(query.to ? { lte: query.to } : {}),
        },
      },
      orderBy: { period: 'desc' },
      take: query.limit,
    });
    return rows.toReversed().map(observationView);
  }

  async documents(query: DocumentsQuery): Promise<DocumentView[]> {
    const rows = await this.prisma.macroDocument.findMany({
      where: {
        ...subjectFilter(query.subjects),
        ...(query.kind ? { kind: query.kind } : {}),
        ...(query.before ? { publishedAt: { lt: query.before } } : {}),
        source: { enabled: true },
      },
      include: { source: sourceName },
      orderBy: { publishedAt: 'desc' },
      take: query.limit,
    });
    return rows.map(documentView);
  }
}
