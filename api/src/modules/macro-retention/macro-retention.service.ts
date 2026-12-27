import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import { MacroSettingsService } from '#/macro-data';
import { retentionCutoffs } from './retention-plan';

export interface PruneResult {
  events: number;
  observations: number;
  documents: number;
  documentBodies: number;
  aiCalls: number;
}

@Injectable()
export class MacroRetention {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: MacroSettingsService,
  ) {}

  async prune(now: Date): Promise<PruneResult> {
    const cutoffs = retentionCutoffs(await this.settings.current(), now);
    const events = cutoffs.events
      ? await this.prisma.macroEvent.deleteMany({
          where: { scheduledAt: { lt: cutoffs.events } },
        })
      : { count: 0 };
    const observations = cutoffs.observations
      ? await this.prisma.macroObservation.deleteMany({
          where: { period: { lt: cutoffs.observations } },
        })
      : { count: 0 };
    const documents = cutoffs.documents
      ? await this.prisma.macroDocument.deleteMany({
          where: { publishedAt: { lt: cutoffs.documents } },
        })
      : { count: 0 };
    const documentBodies = await this.prisma.macroDocument.updateMany({
      where: {
        publishedAt: { lt: cutoffs.documentBodies },
        body: { not: null },
      },
      data: { body: null },
    });
    const aiCalls = await this.prisma.aiCall.deleteMany({
      where: { at: { lt: cutoffs.aiCalls } },
    });
    return {
      events: events.count,
      observations: observations.count,
      documents: documents.count,
      documentBodies: documentBodies.count,
      aiCalls: aiCalls.count,
    };
  }
}
