import { Injectable } from '@nestjs/common';

import { notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database/prisma.service';
import { resolutionSeconds } from '#/market-data/market-data.types';
import type { CandleQuery, InstrumentQuery } from './chart.schemas';
import type { CandleSeries, InstrumentSummary } from './chart.types';
import { toChartCandle } from './price-side';

@Injectable()
export class ChartService {
  constructor(private readonly prisma: PrismaService) {}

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
      include: { source: { select: { name: true } } },
      orderBy: [{ symbol: 'asc' }],
      take: query.limit,
    });
    return rows.map((row) => ({
      id: row.id,
      symbol: row.symbol,
      name: row.name,
      type: row.type,
      source: row.source.name,
    }));
  }

  async instrument(id: string): Promise<InstrumentSummary> {
    const row = await this.prisma.instrument.findUnique({
      where: { id },
      include: { source: { select: { name: true } } },
    });
    if (!row) throw notFound('instrument_not_found');
    return {
      id: row.id,
      symbol: row.symbol,
      name: row.name,
      type: row.type,
      source: row.source.name,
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
    return {
      instrument: query.instrument,
      resolution: query.resolution,
      price: query.price,
      candles: ordered.map((row) => toChartCandle(row, query.price)),
    };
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
