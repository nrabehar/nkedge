import { Injectable } from '@nestjs/common';

import { BiasReader } from '#/macro-bias';
import { MarketAnalysisService } from '#/market-analysis';
import type { ScannerSettings } from '../settings/scanner-settings';
import { adviceOf } from './advice';
import { metricsOf } from './market-metrics';
import { DAY_MS, HOUR_MS, tradingDays } from './price-bar';
import { PriceReader, type LatestPrice } from './price-reader.service';
import type { StoredSnapshot } from './snapshot.types';

const HOURS_PER_DAY = 24;
const DAY_BARS = 460;
const FINE_HOURS = 26;
const MAX_FINE_BARS = 1600;

@Injectable()
export class SnapshotBuilder {
  constructor(
    private readonly prices: PriceReader,
    private readonly analysis: MarketAnalysisService,
    private readonly bias: BiasReader,
  ) {}

  async build(
    symbol: string,
    latest: LatestPrice,
    settings: ScannerSettings,
  ): Promise<StoredSnapshot> {
    const { instrumentId, fine } = latest;
    const hourBars =
      Math.max(settings.usualDays, 32) * HOURS_PER_DAY + HOURS_PER_DAY * 2;
    const fineBars = Math.min(
      MAX_FINE_BARS,
      Math.ceil((FINE_HOURS * HOUR_MS) / fine.stepMs),
    );
    const [fineSeries, hours, days, analysis, bias] = await Promise.all([
      this.prices.recent(instrumentId, fine.resolution, fineBars),
      this.prices.recent(instrumentId, 'H1', hourBars),
      this.prices.recent(instrumentId, 'D1', DAY_BARS),
      this.analysis.read(instrumentId, true),
      this.bias.instrument(symbol),
    ]);
    return {
      ...metricsOf({
        price: latest.price,
        asOf: latest.asOf,
        fine: { bars: fineSeries, stepMs: fine.stepMs },
        hours: { bars: hours, stepMs: HOUR_MS },
        days: { bars: tradingDays(days), stepMs: DAY_MS },
        usualDays: settings.usualDays,
      }),
      pair: bias?.pair ?? null,
      advice: analysis ? adviceOf(analysis) : null,
    };
  }
}
