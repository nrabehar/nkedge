import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database/prisma.service';
import { CoverageStore, type CollectionTask } from './collector.ports';
import { mergeIntervals, type Interval } from './intervals';

@Injectable()
export class PrismaCoverageStore extends CoverageStore {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async covered(task: CollectionTask): Promise<Interval[]> {
    const rows = await this.prisma.coverage.findMany({
      where: { instrumentId: task.instrumentId, resolution: task.resolution },
      orderBy: { fromAt: 'asc' },
      select: { fromAt: true, toAt: true },
    });
    return rows.map((row) => ({
      from: row.fromAt.getTime(),
      to: row.toAt.getTime(),
    }));
  }

  async firstCandle(task: CollectionTask): Promise<number | undefined> {
    const first = await this.prisma.candle.findFirst({
      where: { instrumentId: task.instrumentId, resolution: task.resolution },
      orderBy: { time: 'asc' },
      select: { time: true },
    });
    return first?.time.getTime();
  }

  async markCovered(task: CollectionTask, interval: Interval): Promise<void> {
    const where = {
      instrumentId: task.instrumentId,
      resolution: task.resolution,
    };
    await this.prisma.$transaction(async (tx) => {
      const touching = await tx.coverage.findMany({
        where: {
          ...where,
          fromAt: { lte: new Date(interval.to) },
          toAt: { gte: new Date(interval.from) },
        },
      });
      const merged = mergeIntervals([
        interval,
        ...touching.map((row) => ({
          from: row.fromAt.getTime(),
          to: row.toAt.getTime(),
        })),
      ]);
      await tx.coverage.deleteMany({
        where: { id: { in: touching.map((row) => row.id) } },
      });
      await tx.coverage.createMany({
        data: merged.map((item) => ({
          ...where,
          fromAt: new Date(item.from),
          toAt: new Date(item.to),
        })),
      });
    });
  }
}
