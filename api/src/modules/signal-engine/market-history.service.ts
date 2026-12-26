import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import type { QuotedBar } from './market-bars';

export interface SeriesKey {
  instrumentId: string;
  resolution: string;
}

export interface HistorySlice {
  bars: QuotedBar[];
  prices: string[];
}

interface DecimalLike {
  toNumber(): number;
  toFixed(): string;
}

interface CandleRow {
  time: Date;
  bidOpen: DecimalLike;
  bidHigh: DecimalLike;
  bidLow: DecimalLike;
  bidClose: DecimalLike;
  askOpen: DecimalLike;
  askHigh: DecimalLike;
  askLow: DecimalLike;
  askClose: DecimalLike;
  volume: number;
}

const toBar = (row: CandleRow): QuotedBar => ({
  time: row.time.getTime(),
  bidOpen: row.bidOpen.toNumber(),
  bidHigh: row.bidHigh.toNumber(),
  bidLow: row.bidLow.toNumber(),
  bidClose: row.bidClose.toNumber(),
  askOpen: row.askOpen.toNumber(),
  askHigh: row.askHigh.toNumber(),
  askLow: row.askLow.toNumber(),
  askClose: row.askClose.toNumber(),
  volume: row.volume,
});

const sliceOf = (rows: readonly CandleRow[]): HistorySlice => ({
  bars: rows.map(toBar),
  prices: rows.flatMap((row) => [
    row.bidClose.toFixed(),
    row.askClose.toFixed(),
  ]),
});

@Injectable()
export class MarketHistory {
  constructor(private readonly prisma: PrismaService) {}

  async latest(series: SeriesKey, count: number): Promise<HistorySlice> {
    const rows = await this.prisma.candle.findMany({
      where: series,
      orderBy: { time: 'desc' },
      take: count,
    });
    return sliceOf(rows.toReversed());
  }

  async since(series: SeriesKey, from: number): Promise<HistorySlice> {
    const rows = await this.prisma.candle.findMany({
      where: { ...series, time: { gte: new Date(from) } },
      orderBy: { time: 'asc' },
    });
    return sliceOf(rows);
  }

  async covered(series: SeriesKey): Promise<{ from: number; to: number }[]> {
    const rows = await this.prisma.coverage.findMany({
      where: series,
      orderBy: { fromAt: 'asc' },
      select: { fromAt: true, toAt: true },
    });
    return rows.map((row) => ({
      from: row.fromAt.getTime(),
      to: row.toAt.getTime(),
    }));
  }

  async newest(series: SeriesKey): Promise<number | undefined> {
    const row = await this.prisma.candle.findFirst({
      where: series,
      orderBy: { time: 'desc' },
      select: { time: true },
    });
    return row?.time.getTime();
  }
}
