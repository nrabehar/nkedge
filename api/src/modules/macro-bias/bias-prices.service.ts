import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import type { BiasSettings } from './bias-settings';
import type { PricedPair } from './replay';
import { pairOf } from './subject-pairs';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const RESOLUTION = 'H1';

@Injectable()
export class BiasPricesService {
  constructor(private readonly prisma: PrismaService) {}

  async pairs(now: Date, settings: BiasSettings): Promise<PricedPair[]> {
    const since = new Date(
      now.getTime() - (settings.validation.lookbackDays + 2) * DAY_MS,
    );
    const instruments = await this.prisma.instrument.findMany({
      select: { id: true, symbol: true },
    });
    const mapped = instruments.flatMap((instrument) => {
      const pair = pairOf(instrument.symbol, settings.aliases);
      return pair ? [{ id: instrument.id, pair }] : [];
    });
    const priced = await Promise.all(
      mapped.map(async ({ id, pair }) => {
        const candles = await this.prisma.candle.findMany({
          where: {
            instrumentId: id,
            resolution: RESOLUTION,
            time: { gte: since },
          },
          orderBy: { time: 'asc' },
          select: { time: true, bidClose: true, askClose: true },
        });
        return {
          pair,
          prices: candles.map((candle) => ({
            at: candle.time.getTime() + HOUR_MS,
            price:
              (candle.bidClose.toNumber() + candle.askClose.toNumber()) / 2,
          })),
        };
      }),
    );
    const best = new Map<string, PricedPair>();
    for (const item of priced) {
      const key = `${item.pair.base}/${item.pair.quote}`;
      const current = best.get(key);
      if (!current || item.prices.length > current.prices.length) {
        best.set(key, item);
      }
    }
    return [...best.values()].filter((item) => item.prices.length > 0);
  }
}
