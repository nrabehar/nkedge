import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import type { Principal } from '@core/auth/principal';
import { AuthzService } from '@core/authz/authz.service';
import { PrismaService } from '@core/database/prisma.service';
import { VaultService } from '@core/vault/vault.service';
import { Prisma } from '$prisma/client';
import {
  categoryOf,
  liveResolutions,
} from '#/market-data/providers/provider-descriptor';
import { ProviderRegistry } from '#/market-data/providers/provider-registry.service';
import {
  parseResolution,
  resolutionSeconds,
  TICK_RESOLUTION,
  tickCount,
} from '#/market-data/market-data.types';
import type { CandleQuery, InstrumentQuery } from './chart.schemas';
import type {
  CandleSeries,
  ChartCandle,
  InstrumentDetails,
  InstrumentSummary,
} from './chart.types';
import { formingBucket, formingCandle, needsForming } from './forming-candle';
import { planSession } from './session-plan';
import type { SessionPlan } from './session-plan';
import { aggregateBySession } from './session-bars';
import { toChartCandle, type PricedRow } from './price-side';

const DETAILS_TTL_MS = 60_000;
const DAY_MS = 86_400_000;
const WEEK_MS = 604_800_000;
const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;
const MAX_BASE_ROWS = 30_000;
const MAX_TICK_ROWS = 2_000_000;

const lookbackMs = (targetMs: number): number =>
  targetMs < MINUTE_MS ? HOUR_MS : targetMs <= HOUR_MS ? DAY_MS : WEEK_MS;

const toConfig = (value: unknown): Record<string, string> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, String(item)]),
      )
    : {};

@Injectable()
export class ChartService {
  private readonly details = new Map<
    string,
    { at: number; value: InstrumentDetails }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: VaultService,
    private readonly registry: ProviderRegistry,
    private readonly authz: AuthzService,
  ) {}

  async instrumentDetails(id: string): Promise<InstrumentDetails> {
    const cached = this.details.get(id);
    if (cached && Date.now() - cached.at < DETAILS_TTL_MS) return cached.value;
    const row = await this.prisma.instrument.findUnique({
      where: { id },
      include: { source: true },
    });
    if (!row) throw notFound('instrument_not_found');
    const config = await this.vault.resolve(row.source.config);
    const provider = this.registry.create(
      row.source.provider,
      toConfig(config),
    );
    try {
      const value = (await provider.details?.(row.symbol)) ?? {
        status: 'unknown' as const,
        sessions: [],
      };
      this.details.set(id, { at: Date.now(), value });
      return value;
    } finally {
      await provider.dispose();
    }
  }

  async instruments(
    query: InstrumentQuery,
    principal: Principal,
  ): Promise<InstrumentSummary[]> {
    const candidates = await this.prisma.instrument.findMany({
      where: {
        tradeable: true,
        source: { enabled: true },
        ...(query.source ? { sourceId: query.source } : {}),
        ...(query.type ? { type: query.type } : {}),
        ...(query.q
          ? {
              OR: [
                { symbol: { contains: query.q, mode: 'insensitive' } },
                { name: { contains: query.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { source: { select: { name: true, provider: true } } },
      orderBy: [{ symbol: 'asc' }],
    });
    const allowed = await this.authz.filter(
      principal,
      'instrument',
      candidates.map((row) => row.id),
      'view',
    );
    return candidates
      .filter((row) => allowed.has(row.id))
      .slice(0, query.limit)
      .map((row) => this.summaryOf(row));
  }

  private summaryOf(row: {
    id: string;
    symbol: string;
    name: string;
    type: string;
    source: { name: string; provider: string };
  }): InstrumentSummary {
    const descriptor = this.registry.descriptor(row.source.provider);
    const category = categoryOf(descriptor, row.type);
    return {
      id: row.id,
      symbol: row.symbol,
      name: row.name,
      type: row.type,
      source: row.source.name,
      provider: row.source.provider,
      logo: descriptor?.logo,
      ...(category === undefined ? {} : { category }),
    };
  }

  async instrument(id: string): Promise<InstrumentSummary> {
    const row = await this.prisma.instrument.findUnique({
      where: { id },
      include: { source: { select: { name: true, provider: true } } },
    });
    if (!row) throw notFound('instrument_not_found');
    return this.summaryOf(row);
  }

  async candles(query: CandleQuery): Promise<CandleSeries> {
    await this.instrument(query.instrument);
    const ticks = tickCount(query.resolution);
    if (ticks !== undefined) return this.tickCandles(query, ticks);
    const plan = await this.sessionPlan(query);
    if (plan) return this.sessionCandles(query, plan);
    const rows = await this.prisma.candle.findMany({
      where: {
        instrumentId: query.instrument,
        resolution: query.resolution,
        time: {
          ...(query.from ? { gte: query.from } : {}),
          ...(query.to ? { lt: query.to } : {}),
        },
      },
      orderBy: { time: query.from && !query.to ? 'asc' : 'desc' },
      take: query.limit,
    });
    const ordered = query.from && !query.to ? rows : rows.toReversed();
    const candles = ordered.map((row) => toChartCandle(row, query.price));
    const forming = await this.forming(query, candles, rows.length);
    return {
      instrument: query.instrument,
      resolution: query.resolution,
      price: query.price,
      candles: forming ? [...candles, forming] : candles,
    };
  }

  private async sessionPlan(
    query: CandleQuery,
  ): Promise<SessionPlan | undefined> {
    const rows = await this.prisma.collectionTarget.findMany({
      where: { instrumentId: query.instrument, enabled: true },
      select: {
        resolution: true,
        instrument: { select: { source: { select: { provider: true } } } },
      },
    });
    const descriptor = this.registry.descriptor(
      rows[0]?.instrument.source.provider ?? '',
    );
    const live = descriptor ? liveResolutions(descriptor) : [];
    const codes = rows.map((row) => row.resolution);
    return planSession(
      {
        collected: codes.filter((code) => !live.includes(code)),
        live: codes.filter((code) => live.includes(code)),
      },
      query.resolution,
    );
  }

  private async tickCandles(
    query: CandleQuery,
    ticks: number,
  ): Promise<CandleSeries> {
    const ascending = Boolean(query.from && !query.to);
    const window = Math.min(ticks * query.limit, MAX_TICK_ROWS);
    const lower = query.from
      ? Prisma.sql`AND "time" >= ${query.from}::timestamptz`
      : Prisma.empty;
    const upper = query.to
      ? Prisma.sql`AND "time" < ${query.to}::timestamptz`
      : Prisma.empty;
    const order = ascending ? Prisma.sql`ASC` : Prisma.sql`DESC`;
    const spans = await this.prisma.$queryRaw<
      { start: Date | null; last: Date | null }[]
    >`
      SELECT date_trunc('day', min("time"), 'UTC') AS "start",
        max("time") AS "last"
      FROM (
        SELECT "time" FROM "market"."candles"
        WHERE "instrument_id" = ${query.instrument}::uuid
          AND "resolution" = ${TICK_RESOLUTION} ${lower} ${upper}
        ORDER BY "time" ${order}
        LIMIT ${window}
      ) AS "picked"`;
    const span = spans[0];
    const rows =
      span?.start && span.last
        ? await this.prisma.$queryRaw<PricedRow[]>`
      SELECT min("time") AS "time",
        (array_agg("bid_open" ORDER BY "time"))[1] AS "bidOpen",
        max("bid_high") AS "bidHigh",
        min("bid_low") AS "bidLow",
        (array_agg("bid_close" ORDER BY "time" DESC))[1] AS "bidClose",
        (array_agg("ask_open" ORDER BY "time"))[1] AS "askOpen",
        max("ask_high") AS "askHigh",
        min("ask_low") AS "askLow",
        (array_agg("ask_close" ORDER BY "time" DESC))[1] AS "askClose",
        count(*)::int AS "volume"
      FROM (
        SELECT *,
          date_trunc('day', "time", 'UTC') AS "day",
          (row_number() OVER (
            PARTITION BY date_trunc('day', "time", 'UTC') ORDER BY "time"
          ) - 1) / ${ticks} AS "slot"
        FROM "market"."candles"
        WHERE "instrument_id" = ${query.instrument}::uuid
          AND "resolution" = ${TICK_RESOLUTION}
          AND "time" >= ${span.start}::timestamptz
          AND "time" <= ${span.last}::timestamptz
      ) AS "numbered"
      GROUP BY "day", "slot"
      ORDER BY 1`
        : [];
    const bars = rows.map((row) => toChartCandle(row, query.price));
    const from = query.from?.getTime();
    const inRange =
      from === undefined ? bars : bars.filter((bar) => bar.time >= from);
    return {
      instrument: query.instrument,
      resolution: query.resolution,
      price: query.price,
      candles: ascending
        ? inRange.slice(0, query.limit)
        : inRange.slice(-query.limit),
    };
  }

  private async sessionCandles(
    query: CandleQuery,
    plan: SessionPlan,
  ): Promise<CandleSeries> {
    const ratio = plan.targetMs / plan.baseMs;
    const lookback = Math.ceil(lookbackMs(plan.targetMs) / plan.baseMs);
    const wanted = Math.min(query.limit * ratio, MAX_BASE_ROWS);
    const ascending = Boolean(query.from && !query.to);
    const rows = await this.prisma.candle.findMany({
      where: {
        instrumentId: query.instrument,
        resolution: plan.base,
        time: {
          ...(query.from
            ? { gte: new Date(query.from.getTime() - lookback * plan.baseMs) }
            : {}),
          ...(query.to ? { lt: query.to } : {}),
        },
      },
      orderBy: { time: ascending ? 'asc' : 'desc' },
      take: wanted + lookback,
    });
    const base = (ascending ? rows : rows.toReversed()).map((row) =>
      toChartCandle(row, query.price),
    );
    const forming =
      rows.length < wanted + lookback
        ? await this.formingBase(query, plan, base)
        : undefined;
    const bars = aggregateBySession(
      forming ? [...base, forming] : base,
      plan.baseMs,
      plan.targetMs,
    );
    const from = query.from?.getTime();
    const inRange =
      from === undefined ? bars : bars.filter((bar) => bar.time >= from);
    return {
      instrument: query.instrument,
      resolution: query.resolution,
      price: query.price,
      candles: ascending
        ? inRange.slice(0, query.limit)
        : inRange.slice(-query.limit),
    };
  }

  private async formingBase(
    query: CandleQuery,
    plan: SessionPlan,
    base: readonly ChartCandle[],
  ): Promise<ChartCandle | undefined> {
    if (query.to) return undefined;
    const bucket = Math.floor(Date.now() / plan.baseMs) * plan.baseMs;
    const last = base.at(-1);
    if (last && last.time >= bucket) return undefined;
    const finer = await this.prisma.candle.findMany({
      where: {
        instrumentId: query.instrument,
        resolution: 'M1',
        time: { gte: new Date(bucket) },
      },
      orderBy: { time: 'asc' },
    });
    return formingCandle(
      finer.map((row) => toChartCandle(row, query.price)),
      bucket,
    );
  }

  private async forming(
    query: CandleQuery,
    candles: ChartCandle[],
    fetched: number,
  ): Promise<ChartCandle | undefined> {
    const seconds = resolutionSeconds(query.resolution);
    if (query.to || seconds === undefined || fetched >= query.limit) {
      return undefined;
    }
    const bucket = formingBucket(seconds * 1000, Date.now());
    if (!needsForming(bucket, candles.at(-1)?.time, query.from?.getTime())) {
      return undefined;
    }
    const finer = await this.prisma.candle.findMany({
      where: {
        instrumentId: query.instrument,
        resolution: 'M1',
        time: { gte: new Date(bucket) },
      },
      orderBy: { time: 'asc' },
    });
    return formingCandle(
      finer.map((row) => toChartCandle(row, query.price)),
      bucket,
    );
  }

  async resolutions(): Promise<{ code: string; seconds: number | null }[]> {
    const rows = await this.prisma.collectionTarget.findMany({
      where: { enabled: true, instrument: { source: { enabled: true } } },
      distinct: ['resolution'],
      select: { resolution: true },
    });
    return rows
      .flatMap((row) =>
        parseResolution(row.resolution)
          ? [
              {
                code: row.resolution,
                seconds: resolutionSeconds(row.resolution) ?? null,
              },
            ]
          : [],
      )
      .toSorted((a, b) => (a.seconds ?? 0) - (b.seconds ?? 0));
  }
}
