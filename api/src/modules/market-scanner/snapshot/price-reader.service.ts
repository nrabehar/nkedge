import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import {
  isCalendarResolution,
  resolutionSeconds,
  SECOND_RESOLUTION,
} from '#/market-data';
import type { PriceBar } from './price-bar';

const SECOND_MS = 1000;

export interface LatestPrice {
  instrumentId: string;
  price: number;
  asOf: number;
  fine: { resolution: string; stepMs: number };
}

interface LastRow {
  instrumentId: string;
  resolution: string;
  at: number;
  close: number;
}

const stepOf = (resolution: string): number | undefined => {
  if (isCalendarResolution(resolution) || resolution === SECOND_RESOLUTION)
    return undefined;
  const seconds = resolutionSeconds(resolution);
  return seconds === undefined ? undefined : seconds * SECOND_MS;
};

export const latestOf = (rows: readonly LastRow[]): LatestPrice[] => {
  const best = new Map<string, { row: LastRow; stepMs: number }>();
  for (const row of rows) {
    const stepMs = stepOf(row.resolution);
    if (stepMs === undefined) continue;
    const known = best.get(row.instrumentId);
    const newer =
      !known ||
      row.at > known.row.at ||
      (row.at === known.row.at && stepMs < known.stepMs);
    if (newer) best.set(row.instrumentId, { row, stepMs });
  }
  return [...best.values()].map(({ row, stepMs }) => ({
    instrumentId: row.instrumentId,
    price: row.close,
    asOf: row.at + stepMs,
    fine: { resolution: row.resolution, stepMs },
  }));
};

@Injectable()
export class PriceReader {
  constructor(private readonly prisma: PrismaService) {}

  async latest(): Promise<LatestPrice[]> {
    const rows = await this.prisma.$queryRaw<LastRow[]>`
      SELECT target."instrument_id" AS "instrumentId", target."resolution",
        (extract(epoch FROM last."time") * 1000)::float8 AS "at",
        last."bid_close"::float8 AS "close"
      FROM "collection"."targets" target
      JOIN "market"."instruments" instrument
        ON instrument."id" = target."instrument_id"
      JOIN "sources"."data_sources" source
        ON source."id" = instrument."source_id" AND source."enabled"
      CROSS JOIN LATERAL (
        SELECT candle."time", candle."bid_close"
        FROM "market"."candles" candle
        WHERE candle."instrument_id" = target."instrument_id"
          AND candle."resolution" = target."resolution"
        ORDER BY candle."time" DESC LIMIT 1
      ) last
      WHERE target."enabled"
      ORDER BY target."instrument_id", target."resolution"`;
    return latestOf(rows);
  }

  async recent(
    instrumentId: string,
    resolution: string,
    count: number,
  ): Promise<PriceBar[]> {
    const rows = await this.prisma.$queryRaw<PriceBar[]>`
      SELECT (extract(epoch FROM candle."time") * 1000)::float8 AS "time",
        "bid_open"::float8 AS "open", "bid_high"::float8 AS "high",
        "bid_low"::float8 AS "low", "bid_close"::float8 AS "close"
      FROM "market"."candles" candle
      WHERE "instrument_id" = ${instrumentId}::uuid
        AND "resolution" = ${resolution}
      ORDER BY candle."time" DESC LIMIT ${count}`;
    return rows.toReversed();
  }

  since(
    instrumentId: string,
    resolution: string,
    from: Date,
  ): Promise<PriceBar[]> {
    return this.prisma.$queryRaw<PriceBar[]>`
      SELECT (extract(epoch FROM candle."time") * 1000)::float8 AS "time",
        "bid_open"::float8 AS "open", "bid_high"::float8 AS "high",
        "bid_low"::float8 AS "low", "bid_close"::float8 AS "close"
      FROM "market"."candles" candle
      WHERE "instrument_id" = ${instrumentId}::uuid
        AND "resolution" = ${resolution} AND candle."time" >= ${from}
      ORDER BY candle."time"`;
  }

  at(
    instrumentId: string,
    resolution: string,
    times: readonly Date[],
  ): Promise<PriceBar[]> {
    return this.prisma.$queryRaw<PriceBar[]>`
      SELECT (extract(epoch FROM candle."time") * 1000)::float8 AS "time",
        "bid_open"::float8 AS "open", "bid_high"::float8 AS "high",
        "bid_low"::float8 AS "low", "bid_close"::float8 AS "close"
      FROM "market"."candles" candle
      WHERE "instrument_id" = ${instrumentId}::uuid
        AND "resolution" = ${resolution} AND candle."time" = ANY(${times})
      ORDER BY candle."time"`;
  }
}
