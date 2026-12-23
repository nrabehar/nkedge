import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database/prisma.service';
import { Prisma } from '$prisma/client';
import type { Candle } from '#/market-data/market-data.types';
import { CandleSink, type CollectionTask } from './collector.ports';

const BATCH_SIZE = 1000;

interface SeriesKey {
  instrumentId: string;
  resolution: string;
}

const row = (series: SeriesKey, candle: Candle): Prisma.Sql =>
  Prisma.sql`(
    ${series.instrumentId}::uuid,
    ${series.resolution},
    ${candle.time}::timestamptz,
    ${candle.bid.open}::numeric,
    ${candle.bid.high}::numeric,
    ${candle.bid.low}::numeric,
    ${candle.bid.close}::numeric,
    ${candle.ask.open}::numeric,
    ${candle.ask.high}::numeric,
    ${candle.ask.low}::numeric,
    ${candle.ask.close}::numeric,
    ${candle.volume}::integer
  )`;

export const upsertCandles = async (
  prisma: PrismaService,
  series: SeriesKey,
  candles: readonly Candle[],
): Promise<void> => {
  for (let start = 0; start < candles.length; start += BATCH_SIZE) {
    const rows = candles
      .slice(start, start + BATCH_SIZE)
      .map((candle) => row(series, candle));
    await prisma.$executeRaw`
        INSERT INTO "market"."candles" (
          "instrument_id", "resolution", "time",
          "bid_open", "bid_high", "bid_low", "bid_close",
          "ask_open", "ask_high", "ask_low", "ask_close",
          "volume"
        )
        VALUES ${Prisma.join(rows)}
        ON CONFLICT ("instrument_id", "resolution", "time") DO UPDATE SET
          "bid_open" = EXCLUDED."bid_open",
          "bid_high" = EXCLUDED."bid_high",
          "bid_low" = EXCLUDED."bid_low",
          "bid_close" = EXCLUDED."bid_close",
          "ask_open" = EXCLUDED."ask_open",
          "ask_high" = EXCLUDED."ask_high",
          "ask_low" = EXCLUDED."ask_low",
          "ask_close" = EXCLUDED."ask_close",
          "volume" = EXCLUDED."volume"
      `;
  }
};

@Injectable()
export class PrismaCandleSink extends CandleSink {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  write(task: CollectionTask, candles: Candle[]): Promise<void> {
    return upsertCandles(this.prisma, task, candles);
  }
}
