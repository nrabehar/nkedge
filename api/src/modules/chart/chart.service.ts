import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database/prisma.service';
import { VaultService } from '@core/vault/vault.service';
import { ProviderRegistry } from '#/market-data/providers/provider-registry.service';
import { resolutionSeconds } from '#/market-data/market-data.types';
import type { CandleQuery, InstrumentQuery } from './chart.schemas';
import type {
  CandleSeries,
  ChartCandle,
  InstrumentDetails,
  InstrumentSummary,
} from './chart.types';
import { formingBucket, formingCandle, needsForming } from './forming-candle';
import { toChartCandle } from './price-side';

const DETAILS_TTL_MS = 60_000;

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

  async instruments(query: InstrumentQuery): Promise<InstrumentSummary[]> {
    const rows = await this.prisma.instrument.findMany({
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
      take: query.limit,
    });
    return rows.map((row) => ({
      id: row.id,
      symbol: row.symbol,
      name: row.name,
      type: row.type,
      source: row.source.name,
      provider: row.source.provider,
      logo: this.registry.descriptor(row.source.provider)?.logo,
    }));
  }

  async instrument(id: string): Promise<InstrumentSummary> {
    const row = await this.prisma.instrument.findUnique({
      where: { id },
      include: { source: { select: { name: true, provider: true } } },
    });
    if (!row) throw notFound('instrument_not_found');
    return {
      id: row.id,
      symbol: row.symbol,
      name: row.name,
      type: row.type,
      source: row.source.name,
      provider: row.source.provider,
      logo: this.registry.descriptor(row.source.provider)?.logo,
    };
  }

  async candles(query: CandleQuery): Promise<CandleSeries> {
    await this.instrument(query.instrument);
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

  async resolutions(): Promise<{ code: string; seconds: number }[]> {
    const rows = await this.prisma.collectionTarget.findMany({
      distinct: ['resolution'],
      select: { resolution: true },
    });
    return rows
      .flatMap((row) => {
        const seconds = resolutionSeconds(row.resolution);
        return seconds === undefined ? [] : [{ code: row.resolution, seconds }];
      })
      .toSorted((a, b) => a.seconds - b.seconds);
  }
}
