import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import { ObservationStore, type MacroSettings } from '#/macro-data';
import type { ConnectorDescriptor, SeriesConnector } from '#/macro-sources';
import { seriesSince } from './collection-plan';
import { MacroPublisher } from './macro-publisher.service';

export interface SeriesRun {
  sourceId: string;
  connector: SeriesConnector;
  descriptor: ConnectorDescriptor;
}

@Injectable()
export class SeriesSync {
  constructor(
    private readonly prisma: PrismaService,
    private readonly observations: ObservationStore,
    private readonly publisher: MacroPublisher,
  ) {}

  async run(run: SeriesRun, settings: MacroSettings, now: Date): Promise<void> {
    const series = await this.prisma.macroSeries.findMany({
      where: { sourceId: run.sourceId, enabled: true },
      select: { id: true, ref: true },
    });
    const failures: string[] = [];
    for (const item of series) {
      try {
        const last = await this.observations.lastPeriod(item.id);
        const since = seriesSince(last, settings.seriesOverlapDays);
        const rows = await run.connector.observations(item.ref, since);
        const changed = await this.observations.save(
          item.id,
          rows,
          run.descriptor.publicationLagHours,
          now,
        );
        if (changed > 0) await this.publisher.announce('series', [item.id]);
      } catch (error) {
        failures.push(
          `${item.ref}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    if (failures.length > 0) throw new Error(failures.join(' | '));
  }
}
