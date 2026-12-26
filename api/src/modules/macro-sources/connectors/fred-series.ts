import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import { isoDay, parseNumber } from '../parse-values';
import type { SourceHttp } from '../source-http';

export const fredDescriptor: ConnectorDescriptor = {
  type: 'fred',
  label: 'FRED (St. Louis Fed)',
  kind: 'series',
  site: 'https://fred.stlouisfed.org/docs/api/api_key.html',
  fields: [{ key: 'apiKey', label: 'API key', secret: true, required: true }],
  pollSeconds: 3600,
  minIntervalMs: 600,
  publicationLagHours: 48,
  historyFrom: '2015-01-01',
  presets: [
    {
      ref: 'DGS2',
      name: 'US Treasury 2-year yield',
      subject: 'USD',
      kind: 'yield',
      unit: '%',
    },
    {
      ref: 'DGS10',
      name: 'US Treasury 10-year yield',
      subject: 'USD',
      kind: 'yield',
      unit: '%',
    },
    {
      ref: 'DFII10',
      name: 'US 10-year real yield (TIPS)',
      subject: 'USD',
      kind: 'yield',
      unit: '%',
    },
    {
      ref: 'BAMLH0A0HYM2',
      name: 'US high yield option-adjusted spread',
      subject: 'USD',
      kind: 'credit_spread',
      unit: '%',
    },
  ],
};

export const fredConfigSchema = z.object({ apiKey: z.string().min(1) });
type FredConfig = z.infer<typeof fredConfigSchema>;

const replySchema = z.object({
  observations: z.array(z.object({ date: z.string(), value: z.string() })),
});

export class FredSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(
    private readonly config: FredConfig,
    private readonly http: SourceHttp,
  ) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    const url = new URL('https://api.stlouisfed.org/fred/series/observations');
    url.searchParams.set('series_id', ref);
    url.searchParams.set('api_key', this.config.apiKey);
    url.searchParams.set('file_type', 'json');
    if (since) url.searchParams.set('observation_start', isoDay(since));
    const reply = await this.http.json({ url: url.toString() }, replySchema);
    return reply.observations.flatMap((row) => {
      const value = parseNumber(row.value);
      return value === null ? [] : [{ period: new Date(row.date), value }];
    });
  }
}
