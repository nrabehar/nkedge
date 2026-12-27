import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import type {
  BiasDataset,
  BiasSeries,
  ToneObservation,
  UpcomingEvent,
} from './bias-dataset';
import { pickTones } from './tone-pick';
import type { BiasSettings } from './bias-settings';
import { scoreEvents } from './event-surprise';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const WEEK_DAYS = 7;

const historyDays = (settings: BiasSettings, extraDays: number): number =>
  extraDays +
  Math.max(
    settings.rates.horizonDays + 7,
    settings.risk.lookbackDays,
    settings.geo.lookbackDays,
    settings.funding.lookbackDays,
    settings.positioning.lookbackWeeks * WEEK_DAYS + 14,
    Math.ceil(settings.surprise.lookbackHours / 24) + 1,
  );

@Injectable()
export class BiasDatasetService {
  constructor(private readonly prisma: PrismaService) {}

  async load(
    now: Date,
    settings: BiasSettings,
    extraDays = 0,
  ): Promise<BiasDataset> {
    const since = new Date(
      now.getTime() - historyDays(settings, extraDays) * DAY_MS,
    );
    const [events, upcoming, series, tones] = await Promise.all([
      this.events(now, settings),
      this.upcoming(since, now, settings),
      this.series(since),
      this.tones(since, settings),
    ]);
    return { events, upcoming, series, tones };
  }

  private async events(now: Date, settings: BiasSettings) {
    const minImportance = settings.surprise.importanceWeights.findIndex(
      (weight) => weight > 0,
    );
    const rows = await this.prisma.macroEvent.findMany({
      where: {
        actualAt: { lte: now },
        firstActual: { not: null },
        consensus: { not: null },
        importance: { gte: Math.max(0, minImportance) },
        source: { enabled: true },
      },
      select: {
        sourceId: true,
        code: true,
        title: true,
        subject: true,
        importance: true,
        scheduledAt: true,
        actualAt: true,
        firstActual: true,
        consensus: true,
        consensusAt: true,
      },
    });
    return scoreEvents(rows, settings.surprise);
  }

  private async upcoming(
    since: Date,
    now: Date,
    settings: BiasSettings,
  ): Promise<UpcomingEvent[]> {
    const rows = await this.prisma.macroEvent.findMany({
      where: {
        scheduledAt: {
          gte: since,
          lte: new Date(
            now.getTime() + settings.anticipation.horizonHours * HOUR_MS,
          ),
        },
        consensus: { not: null },
        consensusAt: { not: null },
        source: { enabled: true },
      },
      select: {
        subject: true,
        title: true,
        scheduledAt: true,
        consensus: true,
        consensusAt: true,
      },
    });
    return rows.flatMap((row) =>
      row.consensus === null || row.consensusAt === null
        ? []
        : [
            {
              subject: row.subject,
              title: row.title,
              scheduledAt: row.scheduledAt.getTime(),
              consensus: row.consensus,
              consensusAt: row.consensusAt.getTime(),
            },
          ],
    );
  }

  private async tones(
    since: Date,
    settings: BiasSettings,
  ): Promise<ToneObservation[]> {
    const rows = await this.prisma.documentTone.findMany({
      where: {
        document: { publishedAt: { gte: since }, source: { enabled: true } },
      },
      select: {
        method: true,
        score: true,
        confidence: true,
        document: {
          select: {
            id: true,
            subject: true,
            kind: true,
            title: true,
            publishedAt: true,
            seenAt: true,
          },
        },
      },
    });
    return pickTones(rows, settings.tone.preferAi);
  }

  private async series(since: Date): Promise<BiasSeries[]> {
    const rows = await this.prisma.macroSeries.findMany({
      where: { enabled: true, source: { enabled: true } },
      select: {
        ref: true,
        subject: true,
        kind: true,
        source: { select: { connector: true } },
        observations: {
          where: { period: { gte: since } },
          orderBy: { period: 'asc' },
          select: {
            period: true,
            value: true,
            firstValue: true,
            availableAt: true,
            revisedAt: true,
          },
        },
      },
    });
    return rows.map((row) => ({
      key: `${row.source.connector}:${row.ref}`,
      subject: row.subject,
      kind: row.kind,
      observations: row.observations.map((item) => ({
        period: item.period.getTime(),
        value: item.value,
        firstValue: item.firstValue,
        availableAt: item.availableAt.getTime(),
        revisedAt: item.revisedAt?.getTime() ?? null,
      })),
    }));
  }
}
