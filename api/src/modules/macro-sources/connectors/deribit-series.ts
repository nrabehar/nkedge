import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import type { SourceHttp } from '../source-http';

export const deribitDescriptor: ConnectorDescriptor = {
  type: 'deribit',
  label: 'Deribit implied volatility (DVOL)',
  kind: 'series',
  site: 'https://www.deribit.com/statistics/BTC/volatility-index',
  fields: [],
  pollSeconds: 3600,
  minIntervalMs: 500,
  publicationLagHours: 24,
  presets: [
    {
      ref: 'BTC',
      name: 'Bitcoin implied volatility (DVOL)',
      subject: 'BTC',
      kind: 'volatility',
      unit: 'pts',
    },
    {
      ref: 'ETH',
      name: 'Ether implied volatility (DVOL)',
      subject: 'ETH',
      kind: 'volatility',
      unit: 'pts',
    },
  ],
};

export const deribitConfigSchema = z.object({});

const DAY_MS = 86_400_000;
const HISTORY_MS = 3 * 365 * DAY_MS;
const CURRENCY = /^[A-Z]{2,6}$/;
const MAX_PAGES = 5;

const replySchema = z.object({
  result: z.object({
    data: z.array(z.array(z.number())),
    continuation: z.number().nullable().optional(),
  }),
});

export class DeribitSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    if (!CURRENCY.test(ref)) return [];
    const from = since?.getTime() ?? Date.now() - HISTORY_MS;
    const closes = new Map<number, number>();
    let end = Date.now();
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const reply = await this.http.json(
        {
          url: `https://www.deribit.com/api/v2/public/get_volatility_index_data?currency=${ref}&resolution=1D&start_timestamp=${from}&end_timestamp=${end}`,
        },
        replySchema,
      );
      for (const [time, , , , close] of reply.result.data) {
        if (time !== undefined && close !== undefined) closes.set(time, close);
      }
      const next = reply.result.continuation;
      if (!next || next <= from) break;
      end = next;
    }
    return [...closes]
      .filter(([time]) => time >= from)
      .toSorted(([a], [b]) => a - b)
      .map(([time, value]) => ({ period: new Date(time), value }));
  }
}
