import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@core/database/prisma.service';
import { ConfigService } from '$config/config.service';
import { measurementDue } from './retention';

const DELETE_BATCH = 50_000;

interface KeptSeries {
  id: string;
  instrumentId: string;
  resolution: string;
  maxBars: number | null;
  retainedFrom: Date | null;
  measuredAt: Date | null;
}

@Injectable()
export class SeriesKeeper {
  private readonly logger = new Logger(SeriesKeeper.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async maintain(signal: AbortSignal, now = Date.now()): Promise<void> {
    const { measureIntervalMs } = this.config.collector;
    const series = await this.prisma.collectionTarget.findMany({
      select: {
        id: true,
        instrumentId: true,
        resolution: true,
        maxBars: true,
        retainedFrom: true,
        measuredAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
    for (const item of series) {
      if (signal.aborted) return;
      if (!measurementDue(item.measuredAt, now, measureIntervalMs)) continue;
      try {
        await this.keep(item);
        await this.measure(item);
      } catch (error) {
        this.logger.error(`${item.id} upkeep failed: ${String(error)}`);
      }
    }
  }

  private async keep(item: KeptSeries): Promise<void> {
    const cutoff =
      item.maxBars === null
        ? undefined
        : await this.cutoffOf(item, item.maxBars);
    if (!cutoff) {
      if (item.retainedFrom !== null) {
        await this.prisma.collectionTarget.update({
          where: { id: item.id },
          data: { retainedFrom: null },
        });
      }
      return;
    }
    let removed = 0;
    for (;;) {
      const deleted = await this.prisma.$executeRaw`
        DELETE FROM "market"."candles"
        WHERE "instrument_id" = ${item.instrumentId}::uuid
          AND "resolution" = ${item.resolution}
          AND "time" < LEAST(${cutoff}::timestamptz, (
            SELECT "time" FROM "market"."candles"
            WHERE "instrument_id" = ${item.instrumentId}::uuid
              AND "resolution" = ${item.resolution}
            ORDER BY "time" ASC
            OFFSET ${DELETE_BATCH} LIMIT 1
          ))`;
      removed += deleted;
      if (deleted === 0) break;
    }
    const where = {
      instrumentId: item.instrumentId,
      resolution: item.resolution,
    };
    await this.prisma.$transaction([
      this.prisma.coverage.deleteMany({
        where: { ...where, toAt: { lt: cutoff } },
      }),
      this.prisma.coverage.updateMany({
        where: { ...where, fromAt: { lt: cutoff } },
        data: { fromAt: cutoff },
      }),
      this.prisma.collectionTarget.update({
        where: { id: item.id },
        data: { retainedFrom: cutoff },
      }),
    ]);
    if (removed > 0) this.logger.log(`${item.id} trimmed ${removed} bars`);
  }

  private async cutoffOf(
    item: KeptSeries,
    maxBars: number,
  ): Promise<Date | undefined> {
    const rows = await this.prisma.$queryRaw<{ time: Date }[]>`
      SELECT "time" FROM "market"."candles"
      WHERE "instrument_id" = ${item.instrumentId}::uuid
        AND "resolution" = ${item.resolution}
      ORDER BY "time" DESC
      OFFSET ${maxBars - 1} LIMIT 1`;
    return rows[0]?.time;
  }

  private async measure(item: KeptSeries): Promise<void> {
    const rows = await this.prisma.$queryRaw<
      { bars: number; first: Date | null; last: Date | null }[]
    >`
      SELECT count(*)::int AS "bars", min("time") AS "first", max("time") AS "last"
      FROM "market"."candles"
      WHERE "instrument_id" = ${item.instrumentId}::uuid
        AND "resolution" = ${item.resolution}`;
    const row = rows[0];
    await this.prisma.collectionTarget.update({
      where: { id: item.id },
      data: {
        storedBars: row?.bars ?? 0,
        storedFrom: row?.first ?? null,
        storedTo: row?.last ?? null,
        measuredAt: new Date(),
      },
    });
  }
}
