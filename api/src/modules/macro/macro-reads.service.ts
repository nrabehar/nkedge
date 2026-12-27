import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import {
  documentDetailView,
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
  DocumentDetailView,
  DocumentView,
  EventView,
  ObservationView,
  SeriesView,
} from './macro.types';

const sourceName = { select: { name: true } } as const;

const documentListFields = {
  id: true,
  subject: true,
  title: true,
  url: true,
  kind: true,
  publishedAt: true,
  summary: true,
  source: sourceName,
} as const;

const subjectFilter = (subjects: string[] | undefined) =>
  subjects && subjects.length > 0 ? { subject: { in: subjects } } : {};

const sourceFilter = (sourceId: string | undefined) =>
  sourceId ? { sourceId } : {};

const titleFilter = (search: string | undefined) =>
  search ? { title: { contains: search, mode: 'insensitive' as const } } : {};

@Injectable()
export class MacroReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async events(query: EventsQuery): Promise<EventView[]> {
    const rows = await this.prisma.macroEvent.findMany({
      where: {
        ...subjectFilter(query.subjects),
        scheduledAt: { gte: query.from, lt: query.to },
        importance: { gte: query.minImportance },
        ...sourceFilter(query.sourceId),
        ...titleFilter(query.search),
        source: { enabled: true },
      },
      include: { source: sourceName },
      orderBy: [{ scheduledAt: query.order }, { importance: 'desc' }],
      take: query.limit,
    });
    return rows.map(eventView);
  }

  async series(query: SeriesQuery): Promise<SeriesView[]> {
    const rows = await this.prisma.macroSeries.findMany({
      where: {
        ...subjectFilter(query.subjects),
        ...(query.kind ? { kind: query.kind } : {}),
        ...sourceFilter(query.sourceId),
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
        ...sourceFilter(query.sourceId),
        ...titleFilter(query.search),
        source: { enabled: true },
      },
      select: documentListFields,
      orderBy: { publishedAt: 'desc' },
      take: query.limit,
    });
    return rows.map(documentView);
  }

  async document(id: string): Promise<DocumentDetailView> {
    const row = await this.prisma.macroDocument.findUnique({
      where: { id },
      include: { source: sourceName, tones: { orderBy: { method: 'asc' } } },
    });
    if (!row) throw notFound('macro_document_not_found');
    return documentDetailView(row);
  }
}
