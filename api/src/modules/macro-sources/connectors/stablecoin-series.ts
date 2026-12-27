import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import type { SourceHttp } from '../source-http';

export const stablecoinDescriptor: ConnectorDescriptor = {
  type: 'stablecoins',
  label: 'Stablecoin supply (DefiLlama)',
  kind: 'series',
  site: 'https://defillama.com/stablecoins',
  fields: [],
  pollSeconds: 3600,
  minIntervalMs: 2000,
  publicationLagHours: 24,
  presets: [
    {
      ref: 'ALL',
      name: 'Stablecoins in circulation',
      subject: 'BTC',
      kind: 'liquidity',
      unit: 'USD bn',
    },
  ],
};

export const stablecoinConfigSchema = z.object({});

const BILLION = 1e9;
const URLS: Record<string, string> = {
  ALL: 'https://stablecoins.llama.fi/stablecoincharts/all',
};

const replySchema = z.array(
  z.object({
    date: z.union([z.string(), z.number()]),
    totalCirculatingUSD: z.record(z.string(), z.number()).optional(),
  }),
);

export class StablecoinSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    const url = URLS[ref];
    if (!url) return [];
    const rows = await this.http.json({ url }, replySchema);
    return rows.flatMap((row) => {
      const period = new Date(Number(row.date) * 1000);
      const values = Object.values(row.totalCirculatingUSD ?? {});
      if (Number.isNaN(period.getTime()) || values.length === 0) return [];
      if (since && period < since) return [];
      const total = values.reduce((sum, value) => sum + value, 0);
      return [{ period, value: total / BILLION }];
    });
  }
}
