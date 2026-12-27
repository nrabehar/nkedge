import { Injectable } from '@nestjs/common';

import { Prisma } from '$prisma/client';
import { PrismaService } from '@core/database';
import { stepMs, tickCount } from '#/market-data';
import type { DayClose } from './correlation';
import { ratePath, type RateStep } from './currencies';
import type { TouchCandle } from './touch';
import type { TradeSide } from './trade-math';

const SERIES = ['T1', 'S1', 'M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1'];
const SCANNED = ['M1', 'M5', 'M15', 'M30', 'H1'];
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const STALE_RATE_MS = 10 * DAY_MS;
const LATE_SERIES_MS = 2 * HOUR_MS;

export interface MarketPrice {
  bid: number;
  ask: number;
  at: Date;
}

export interface Rate {
  value: number;
  at: Date | null;
}

interface PriceRow {
  id: string;
  resolution: string;
  time: Date;
  bid: number;
  ask: number;
}

const endOf = (row: { resolution: string; time: Date }): number =>
  row.time.getTime() +
  (tickCount(row.resolution) === undefined ? stepMs(row.resolution) : 0);

@Injectable()
export class MarketPrices {
  constructor(private readonly prisma: PrismaService) {}

  async latest(
    instrumentIds: readonly string[],
    at = new Date(),
  ): Promise<Map<string, MarketPrice>> {
    const ids = [...new Set(instrumentIds)];
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.$queryRaw<PriceRow[]>`
      SELECT i.id::text AS "id", r.code AS "resolution", c."time" AS "time",
        c."bid_close"::float8 AS "bid", c."ask_close"::float8 AS "ask"
      FROM unnest(${ids}::uuid[]) AS i(id)
      CROSS JOIN unnest(${SERIES}::text[]) AS r(code)
      CROSS JOIN LATERAL (
        SELECT "time", "bid_close", "ask_close" FROM "market"."candles"
        WHERE "instrument_id" = i.id AND "resolution" = r.code
          AND "time" <= ${at}
        ORDER BY "time" DESC LIMIT 1
      ) c`;
    const prices = new Map<string, MarketPrice>();
    for (const row of rows) {
      const end = Math.min(endOf(row), at.getTime());
      const known = prices.get(row.id);
      if (known && known.at.getTime() >= end) continue;
      prices.set(row.id, { bid: row.bid, ask: row.ask, at: new Date(end) });
    }
    return prices;
  }

  async rate(from: string, to: string, at = new Date()): Promise<Rate | null> {
    if (from === to) return { value: 1, at: null };
    const pairs = await this.pairs();
    const path = ratePath(from, to, new Set(pairs.keys()));
    if (!path) return null;
    const ids = path.flatMap(({ symbol }) => pairs.get(symbol) ?? []);
    const prices = await this.latest(ids, at);
    let value = 1;
    let oldest = at;
    for (const step of path) {
      const price = this.stepPrice(step, pairs, prices, at);
      if (!price) return null;
      value *= step.inverse ? 1 / price.middle : price.middle;
      if (price.at < oldest) oldest = price.at;
    }
    return { value, at: oldest };
  }

  async days(
    instrumentIds: readonly string[],
    count: number,
  ): Promise<Map<string, DayClose[]>> {
    const ids = [...new Set(instrumentIds)];
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.$queryRaw<
      { id: string; day: number; close: number }[]
    >`
      SELECT "instrument_id"::text AS "id",
        floor(extract(epoch FROM "time") / 86400)::float8 AS "day",
        "bid_close"::float8 AS "close"
      FROM "market"."candles"
      WHERE "instrument_id" = ANY(${ids}::uuid[]) AND "resolution" = 'D1'
        AND "time" >= ${new Date(Date.now() - count * DAY_MS)}
      ORDER BY "time"`;
    const days = new Map<string, DayClose[]>();
    for (const { id, day, close } of rows) {
      const list = days.get(id) ?? [];
      list.push({ day, close });
      days.set(id, list);
    }
    return days;
  }

  async scanSeries(instrumentId: string): Promise<string | undefined> {
    const rows = await this.prisma.$queryRaw<
      { resolution: string; time: Date }[]
    >`
      SELECT r.code AS "resolution", c."time" AS "time"
      FROM unnest(${SCANNED}::text[]) AS r(code)
      CROSS JOIN LATERAL (
        SELECT "time" FROM "market"."candles"
        WHERE "instrument_id" = ${instrumentId}::uuid AND "resolution" = r.code
        ORDER BY "time" DESC LIMIT 1
      ) c`;
    const newest = Math.max(...rows.map(endOf));
    const current = new Set(
      rows
        .filter((row) => endOf(row) >= newest - LATE_SERIES_MS)
        .map((row) => row.resolution),
    );
    return SCANNED.find((code) => current.has(code));
  }

  async firstTouch(
    instrumentId: string,
    resolution: string,
    side: TradeSide,
    levels: { stop: number | null; target: number | null },
    from: Date,
  ): Promise<TouchCandle | undefined> {
    const [open, high, low] =
      side === 'long'
        ? [
            Prisma.sql`"bid_open"`,
            Prisma.sql`"bid_high"`,
            Prisma.sql`"bid_low"`,
          ]
        : [
            Prisma.sql`"ask_open"`,
            Prisma.sql`"ask_high"`,
            Prisma.sql`"ask_low"`,
          ];
    const below = side === 'long' ? levels.stop : levels.target;
    const above = side === 'long' ? levels.target : levels.stop;
    const tests = [
      ...(below === null ? [] : [Prisma.sql`${low} <= ${below}`]),
      ...(above === null ? [] : [Prisma.sql`${high} >= ${above}`]),
    ];
    if (tests.length === 0) return undefined;
    const rows = await this.prisma.$queryRaw<TouchCandle[]>`
      SELECT "time", ${open}::float8 AS "open", ${high}::float8 AS "high",
        ${low}::float8 AS "low"
      FROM "market"."candles"
      WHERE "instrument_id" = ${instrumentId}::uuid
        AND "resolution" = ${resolution} AND "time" >= ${from}
        AND (${Prisma.join(tests, ' OR ')})
      ORDER BY "time" LIMIT 1`;
    return rows[0];
  }

  private stepPrice(
    { symbol }: RateStep,
    pairs: ReadonlyMap<string, string>,
    prices: ReadonlyMap<string, MarketPrice>,
    at: Date,
  ): { middle: number; at: Date } | undefined {
    const price = prices.get(pairs.get(symbol) ?? '');
    if (!price || at.getTime() - price.at.getTime() > STALE_RATE_MS) {
      return undefined;
    }
    const middle = (price.bid + price.ask) / 2;
    return middle > 0 ? { middle, at: price.at } : undefined;
  }

  private async pairs(): Promise<Map<string, string>> {
    const rows = await this.prisma.instrument.findMany({
      where: { source: { enabled: true }, targets: { some: {} } },
      select: { id: true, symbol: true },
    });
    return new Map(
      rows
        .filter((row) => /^[A-Z]{6}$/.test(row.symbol))
        .map((row) => [row.symbol, row.id]),
    );
  }
}
