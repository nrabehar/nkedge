import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import { SourceCatalog, SourceStateStore } from '#/macro-data';
import { connectorDescriptors } from '#/macro-sources';
import {
  connectorView,
  latestObservation,
  seriesView,
  sourceView,
} from './macro-views';
import type {
  CreateSeries,
  CreateSource,
  UpdateSeries,
  UpdateSource,
} from './macro.schemas';
import type { ConnectorView, SeriesView, SourceView } from './macro.types';

const sourceInclude = {
  state: true,
  _count: { select: { series: true } },
} as const;

@Injectable()
export class MacroAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: SourceCatalog,
    private readonly states: SourceStateStore,
  ) {}

  connectors(): ConnectorView[] {
    return connectorDescriptors().map(connectorView);
  }

  async sources(): Promise<SourceView[]> {
    const rows = await this.prisma.macroSource.findMany({
      include: sourceInclude,
      orderBy: { name: 'asc' },
    });
    return rows.map(sourceView);
  }

  async source(id: string): Promise<SourceView> {
    const row = await this.prisma.macroSource.findUnique({
      where: { id },
      include: sourceInclude,
    });
    if (!row) throw notFound('macro_source_not_found');
    return sourceView(row);
  }

  async create(body: CreateSource): Promise<SourceView> {
    return this.source(await this.catalog.create(body));
  }

  async update(id: string, body: UpdateSource): Promise<SourceView> {
    await this.catalog.update(id, body);
    return this.source(id);
  }

  remove(id: string): Promise<void> {
    return this.catalog.remove(id);
  }

  async runNow(id: string): Promise<void> {
    await this.source(id);
    await this.states.rescheduleNow(id);
  }

  async sourceSeries(sourceId: string): Promise<SeriesView[]> {
    await this.source(sourceId);
    const rows = await this.prisma.macroSeries.findMany({
      where: { sourceId },
      include: latestObservation,
      orderBy: { name: 'asc' },
    });
    return rows.map(seriesView);
  }

  addSeries(sourceId: string, body: CreateSeries): Promise<string> {
    return this.catalog.addSeries(sourceId, body);
  }

  updateSeries(id: string, body: UpdateSeries): Promise<void> {
    return this.catalog.updateSeries(id, body);
  }

  removeSeries(id: string): Promise<void> {
    return this.catalog.removeSeries(id);
  }
}
