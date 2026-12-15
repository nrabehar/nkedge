import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database/prisma.service';
import { Prisma } from '$prisma/client';
import type { Candle } from '#/market-data/market-data.types';
import { CandleSink, type CollectionTask } from './collector.ports';

const BATCH_SIZE = 1000;

const row = (task: CollectionTask, candle: Candle): Prisma.Sql =>
  Prisma.sql`(
    ${task.instrumentId}::uuid,
    ${task.resolution},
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

@Injectable()
export class PrismaCandleSink extends CandleSink {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async write(task: CollectionTask, candles: Candle[]): Promise<void> {
    for (let start = 0; start < candles.length; start += BATCH_SIZE) {
      const rows = candles
        .slice(start, start + BATCH_SIZE)
        .map((candle) => row(task, candle));
      await this.prisma.$executeRaw`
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
  }
}
