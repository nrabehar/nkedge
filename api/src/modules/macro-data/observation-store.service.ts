import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import type { Observation } from '#/macro-sources';
import { planObservation } from './record-plans';

@Injectable()
export class ObservationStore {
  constructor(private readonly prisma: PrismaService) {}

  async lastPeriod(seriesId: string): Promise<Date | undefined> {
    const row = await this.prisma.macroObservation.findFirst({
      where: { seriesId },
      orderBy: { period: 'desc' },
      select: { period: true },
    });
    return row?.period;
  }

  async save(
    seriesId: string,
    observations: readonly Observation[],
    lagHours: number,
    now: Date,
  ): Promise<number> {
    if (observations.length === 0) return 0;
    const rows = await this.prisma.macroObservation.findMany({
      where: {
        seriesId,
        period: { in: observations.map((item) => item.period) },
      },
      select: {
        period: true,
        value: true,
        firstValue: true,
        availableAt: true,
        revisedAt: true,
      },
    });
    const stored = new Map(
      rows.map((row) => [row.period.getTime(), row] as const),
    );
    const created = [];
    let changed = 0;
    for (const observation of observations) {
      const current = stored.get(observation.period.getTime());
      const next = planObservation(current, observation, lagHours, now);
      if (!next) continue;
      changed++;
      if (current) {
        await this.prisma.macroObservation.update({
          where: {
            seriesId_period: { seriesId, period: observation.period },
          },
          data: next,
        });
      } else {
        created.push({ ...next, seriesId, period: observation.period });
      }
    }
    if (created.length > 0) {
      await this.prisma.macroObservation.createMany({
        data: created,
        skipDuplicates: true,
      });
    }
    return changed;
  }
}
