import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@core/database/prisma.service';
import { ConfigService } from '$config/config.service';
import { allocateBars, extendedStart, measurementDue } from './retention';
import { storedSize } from './stored-size';

const DELETE_BATCH = 50_000;

interface KeptSeries {
  id: string;
  instrumentId: string;
  resolution: string;
  retainedFrom: Date | null;
  storedBars: number;
  storedFrom: Date | null;
  storedTo: Date | null;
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
    const [series, budgets] = await Promise.all([
      this.prisma.collectionTarget.findMany({
        select: {
          id: true,
          instrumentId: true,
          resolution: true,
          retainedFrom: true,
          storedBars: true,
          storedFrom: true,
          storedTo: true,
          measuredAt: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.collectionBudget.findMany(),
    ]);
    const due = (item: KeptSeries) =>
      measurementDue(item.measuredAt, now, measureIntervalMs);
    const pairs = new Map<string, KeptSeries[]>();
    for (const item of series) {
      pairs.set(item.instrumentId, [
        ...(pairs.get(item.instrumentId) ?? []),
        item,
      ]);
    }
    const budgetOf = new Map(
      budgets.map((item) => [item.instrumentId, Number(item.maxBytes)]),
    );
    for (const [instrumentId, items] of pairs) {
      if (signal.aborted) return;
      if (!items.some(due)) continue;
      try {
        const measured: KeptSeries[] = [];
        for (const item of items) {
          measured.push(due(item) ? await this.measure(item) : item);
        }
        await this.keepWithin(measured, budgetOf.get(instrumentId));
      } catch (error) {
        this.logger.error(`${instrumentId} upkeep failed: ${String(error)}`);
      }
    }
  }

  private async keepWithin(
    items: readonly KeptSeries[],
    maxBytes: number | undefined,
  ): Promise<void> {
    const { bytesPerBar } = await storedSize(this.prisma);
    const limits =
      maxBytes === undefined || bytesPerBar === 0
        ? new Map<string, number | null>()
        : allocateBars(
            Math.floor(maxBytes / bytesPerBar),
            items.map((item) => ({
              id: item.id,
              storedBars: item.storedBars,
              trimmed: item.retainedFrom !== null,
            })),
          );
    for (const item of items) {
      if (await this.keep(item, limits.get(item.id) ?? null)) {
        await this.measure(item);
      }
    }
  }

  private async keep(
    item: KeptSeries,
    maxBars: number | null,
  ): Promise<boolean> {
    const cutoff =
      maxBars === null ? undefined : await this.cutoffOf(item, maxBars);
    if (!cutoff) {
      const retainedFrom =
        maxBars === null || item.retainedFrom === null
          ? null
          : extendedStart(item, maxBars);
      if (retainedFrom?.getTime() !== item.retainedFrom?.getTime()) {
        await this.prisma.collectionTarget.update({
          where: { id: item.id },
          data: { retainedFrom },
        });
      }
      return false;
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
    return removed > 0;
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

  private async measure(item: KeptSeries): Promise<KeptSeries> {
    const rows = await this.prisma.$queryRaw<
      { bars: number; first: Date | null; last: Date | null }[]
    >`
      SELECT count(*)::int AS "bars", min("time") AS "first", max("time") AS "last"
      FROM "market"."candles"
      WHERE "instrument_id" = ${item.instrumentId}::uuid
        AND "resolution" = ${item.resolution}`;
    const row = rows[0];
    const stored = {
      storedBars: row?.bars ?? 0,
      storedFrom: row?.first ?? null,
      storedTo: row?.last ?? null,
      measuredAt: new Date(),
    };
    await this.prisma.collectionTarget.update({
      where: { id: item.id },
      data: stored,
    });
    return { ...item, ...stored };
  }
}
