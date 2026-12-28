import { Injectable } from '@nestjs/common';

import type { ScannerSettings } from '../settings/scanner-settings';
import { DAY_MS, tradingDays } from '../snapshot/price-bar';
import { PriceReader } from '../snapshot/price-reader.service';
import { linksOf, type DailyCloses } from './market-links';
import { profileOf } from './market-profile';
import type { MarketLinkSet, MarketProfile } from './profile.types';

const ALL_HISTORY = new Date(0);

@Injectable()
export class ProfileBuilder {
  constructor(private readonly prices: PriceReader) {}

  async profile(
    instrumentId: string,
    settings: ScannerSettings,
    now: number,
  ): Promise<MarketProfile> {
    const hours = await this.prices.since(
      instrumentId,
      'H1',
      new Date(now - settings.hoursDays * DAY_MS),
    );
    const days = await this.prices.since(instrumentId, 'D1', ALL_HISTORY);
    return profileOf(hours, tradingDays(days), now);
  }

  async links(
    instrumentIds: readonly string[],
    settings: ScannerSettings,
    now: number,
  ): Promise<MarketLinkSet> {
    const from = new Date(now - (settings.correlationDays + 1) * DAY_MS);
    const markets: DailyCloses[] = [];
    for (const id of instrumentIds) {
      const days = tradingDays(await this.prices.since(id, 'D1', from));
      markets.push({
        id,
        closes: new Map(days.map((bar) => [bar.time, bar.close])),
      });
    }
    return linksOf(markets);
  }
}
