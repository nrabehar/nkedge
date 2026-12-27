import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import type { Bar } from './indicators';

interface Row {
  at: number;
  high: number;
  low: number;
  close: number;
  spread: number;
}

@Injectable()
export class BarReader {
  constructor(private readonly prisma: PrismaService) {}

  async closed(
    instrumentId: string,
    resolution: string,
    stepMs: number,
    count: number,
    now: number,
  ): Promise<Bar[]> {
    const until = new Date(now - stepMs);
    const rows = await this.prisma.$queryRaw<Row[]>`
      SELECT (extract(epoch FROM "time") * 1000)::float8 AS "at",
        "bid_high"::float8 AS "high", "bid_low"::float8 AS "low",
        "bid_close"::float8 AS "close",
        ("ask_close" - "bid_close")::float8 AS "spread"
      FROM "market"."candles"
      WHERE "instrument_id" = ${instrumentId}::uuid
        AND "resolution" = ${resolution} AND "time" <= ${until}
      ORDER BY "time" DESC LIMIT ${count}`;
    return rows
      .map(({ at, high, low, close, spread }) => ({
        time: at,
        high,
        low,
        close,
        spread,
      }))
      .toReversed();
  }
}
