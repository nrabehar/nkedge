import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import { parseCsv, parseNumber, parseUsDate } from '../parse-values';
import type { SourceHttp } from '../source-http';

export const cboeDescriptor: ConnectorDescriptor = {
  type: 'cboe',
  label: 'Cboe volatility indices',
  kind: 'series',
  site: 'https://www.cboe.com/tradable_products/vix/vix_historical_data/',
  fields: [],
  pollSeconds: 3600,
  minIntervalMs: 2000,
  publicationLagHours: 24,
  historyFrom: '2015-01-01',
  presets: [
    {
      ref: 'VIX',
      name: 'Cboe VIX close',
      subject: 'USD',
      kind: 'volatility',
      unit: 'pts',
    },
    {
      ref: 'OVX',
      name: 'Cboe crude oil volatility close',
      subject: 'WTI',
      kind: 'volatility',
      unit: 'pts',
    },
    {
      ref: 'GVZ',
      name: 'Cboe gold volatility close',
      subject: 'XAU',
      kind: 'volatility',
      unit: 'pts',
    },
    {
      ref: 'VIX9D',
      name: 'Cboe 9-day volatility close',
      subject: 'USD',
      kind: 'volatility',
      unit: 'pts',
    },
    {
      ref: 'VIX3M',
      name: 'Cboe 3-month volatility close',
      subject: 'USD',
      kind: 'volatility',
      unit: 'pts',
    },
    {
      ref: 'VVIX',
      name: 'Cboe volatility of volatility',
      subject: 'USD',
      kind: 'volatility',
      unit: 'pts',
    },
    {
      ref: 'SKEW',
      name: 'Cboe S&P 500 tail risk (SKEW)',
      subject: 'SPX',
      kind: 'volatility',
      unit: 'pts',
    },
  ],
};

export const cboeConfigSchema = z.object({});

const SYMBOL = /^[A-Z0-9]{2,8}$/;

export class CboeSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    if (!SYMBOL.test(ref)) return [];
    const text = await this.http.text({
      url: `https://cdn.cboe.com/api/global/us_indices/daily_prices/${ref}_History.csv`,
    });
    const [header, ...rows] = parseCsv(text);
    const close = header?.findIndex((cell) => cell.toUpperCase() === 'CLOSE');
    const column = close === undefined || close < 0 ? 1 : close;
    return rows.flatMap((row) => {
      const period = parseUsDate(row[0] ?? '');
      const value = parseNumber(row[column]);
      if (!period || value === null || (since && period < since)) return [];
      return [{ period, value }];
    });
  }
}
