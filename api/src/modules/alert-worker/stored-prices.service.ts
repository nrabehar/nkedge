import { Injectable } from '@nestjs/common';

import { barTimeOf, type BarClose, type PriceSpan } from '#/alerts';
import { LIVE_RESOLUTIONS, resolutionSeconds } from '#/market-data';
import { PrismaService } from '@core/database';
import { Prisma } from '$prisma/client';
import type { PriceSide } from './quote-book';

const RELOAD_MS = 10_000;
const MAX_ROWS = 6000;
const WEEK_MS = 604_800_000;
const MONDAY_OFFSET_MS = 345_600_000;

export interface StoredSeries {
  resolution: string;
  step: number;
  collectedTo: number;
  closedTo: number;
}

export interface StoredBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface CoverageRow {
  instrumentId: string;
  resolution: string;
  toAt: Date | null;
}

const fieldOf = (side: PriceSide, name: string): Prisma.Sql => {
  const bid = Prisma.raw(`"bid_${name}"`);
  const ask = Prisma.raw(`"ask_${name}"`);
  if (side === 'bid') return bid;
  return side === 'ask' ? ask : Prisma.sql`(${bid} + ${ask}) / 2`;
};

export const closedEnd = (lastCovered: number, step: number): number =>
  barTimeOf(lastCovered, step) + step;

const divides = (step: number, series: StoredSeries): boolean =>
  step % series.step === 0;

@Injectable()
export class StoredPrices {
  private byInstrument = new Map<string, StoredSeries[]>();
  private loadedAt = 0;

  constructor(private readonly prisma: PrismaService) {}

  async refresh(now: number): Promise<void> {
    if (now - this.loadedAt < RELOAD_MS) return;
    this.loadedAt = now;
    const rows = await this.prisma.$queryRaw<CoverageRow[]>`
      SELECT t."instrument_id" AS "instrumentId", t."resolution",
        (SELECT max(c."to_at") FROM "collection"."coverage" c
          WHERE c."instrument_id" = t."instrument_id"
            AND c."resolution" = t."resolution") AS "toAt"
      FROM "collection"."targets" t
      JOIN "market"."instruments" i ON i."id" = t."instrument_id"
      JOIN "sources"."data_sources" s ON s."id" = i."source_id"
      WHERE t."enabled" AND s."enabled"
        AND t."resolution" NOT IN (${Prisma.join([...LIVE_RESOLUTIONS])})`;
    const next = new Map<string, StoredSeries[]>();
    for (const { instrumentId, resolution, toAt } of rows) {
      const seconds = resolutionSeconds(resolution);
      if (seconds === undefined || !toAt) continue;
      const step = seconds * 1000;
      const series = next.get(instrumentId) ?? [];
      const at = toAt.getTime();
      series.push({
        resolution,
        step,
        collectedTo: at + step,
        closedTo: closedEnd(at, step),
      });
      next.set(instrumentId, series);
    }
    for (const series of next.values()) series.sort((a, b) => a.step - b.step);
    this.byInstrument = next;
  }

  watched(): ReadonlyMap<string, readonly StoredSeries[]> {
    return this.byInstrument;
  }

  collectedTo(instrumentId: string): number | undefined {
    const series = this.byInstrument.get(instrumentId);
    return series && Math.max(...series.map((item) => item.collectedTo));
  }

  finestEnd(instrumentId: string, step: number): number | undefined {
    return this.byInstrument
      .get(instrumentId)
      ?.find((item) => divides(step, item))?.closedTo;
  }

  async spans(
    instrumentId: string,
    side: PriceSide,
    from: number,
    to: number,
  ): Promise<PriceSpan[]> {
    const all = this.byInstrument.get(instrumentId) ?? [];
    const series =
      all.find((item) => (to - from) / item.step <= MAX_ROWS) ?? all.at(-1);
    if (!series) return [];
    const bars = await this.read(instrumentId, side, series, series.step, from);
    return bars.map((bar) => ({
      from: bar.time,
      to: bar.time + series.step,
      high: bar.high,
      low: bar.low,
      close: bar.close,
    }));
  }

  async closes(
    instrumentId: string,
    side: PriceSide,
    step: number,
    from: number,
  ): Promise<BarClose[]> {
    const series = this.byInstrument
      .get(instrumentId)
      ?.find((item) => divides(step, item));
    if (!series) return [];
    const bars = await this.read(instrumentId, side, series, step, from);
    return bars
      .filter((bar) => bar.time + step <= series.closedTo)
      .map((bar) => ({
        barTime: bar.time,
        end: bar.time + step,
        close: bar.close,
      }));
  }

  async bars(
    instrumentId: string,
    side: PriceSide,
    step: number,
    count: number,
    now: number,
  ): Promise<StoredBar[]> {
    const usable = (this.byInstrument.get(instrumentId) ?? []).filter((item) =>
      divides(step, item),
    );
    const coarse = usable.at(-1);
    if (!coarse) return [];
    const from = now - step * count * 2;
    const history = await this.read(
      instrumentId,
      side,
      coarse,
      step,
      from,
      count,
    );
    const fine = usable[0];
    if (!fine || fine === coarse) return history;
    const tail = await this.read(
      instrumentId,
      side,
      fine,
      step,
      history.at(-1)?.time ?? from,
    );
    const first = tail[0]?.time ?? Number.POSITIVE_INFINITY;
    return [...history.filter((bar) => bar.time < first), ...tail].slice(
      -count,
    );
  }

  private async read(
    instrumentId: string,
    side: PriceSide,
    series: StoredSeries,
    step: number,
    from: number,
    count = MAX_ROWS,
  ): Promise<StoredBar[]> {
    const offset = step % WEEK_MS === 0 ? MONDAY_OFFSET_MS : 0;
    const start = Math.floor((from - offset) / step) * step + offset;
    const bucket = Prisma.sql`(floor((extract(epoch FROM "time") * 1000 - ${offset}::bigint) / ${step}::bigint) * ${step}::bigint + ${offset}::bigint)::float8`;
    const [open, high, low, close] = ['open', 'high', 'low', 'close'].map(
      (name) => fieldOf(side, name),
    );
    const rows = await this.prisma.$queryRaw<StoredBar[]>`
      SELECT ${bucket} AS "time",
        (array_agg(${open ?? Prisma.empty} ORDER BY "time"))[1]::float8 AS "open",
        max(${high ?? Prisma.empty})::float8 AS "high",
        min(${low ?? Prisma.empty})::float8 AS "low",
        (array_agg(${close ?? Prisma.empty} ORDER BY "time" DESC))[1]::float8 AS "close",
        sum("volume")::float8 AS "volume"
      FROM "market"."candles"
      WHERE "instrument_id" = ${instrumentId}::uuid
        AND "resolution" = ${series.resolution}
        AND "time" >= ${new Date(start)}
      GROUP BY 1 ORDER BY 1 DESC LIMIT ${count}`;
    return rows.toReversed();
  }
}
