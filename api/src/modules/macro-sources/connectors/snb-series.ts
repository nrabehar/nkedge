import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import type { SourceHttp } from '../source-http';

export const snbDescriptor: ConnectorDescriptor = {
  type: 'snb',
  label: 'Swiss National Bank data portal',
  kind: 'series',
  site: 'https://data.snb.ch',
  fields: [],
  pollSeconds: 3600,
  minIntervalMs: 1000,
  publicationLagHours: 744,
  historyFrom: '2015-01-01',
  presets: [
    {
      ref: 'snboffzisa:LZ',
      name: 'SNB policy rate',
      subject: 'CHF',
      kind: 'policy_rate',
      unit: '%',
    },
  ],
};

export const snbConfigSchema = z.object({});

const replySchema = z.object({
  timeseries: z.array(
    z.object({
      metadata: z.object({ key: z.string() }),
      values: z.array(
        z.object({ date: z.string(), value: z.number().nullable() }),
      ),
    }),
  ),
});

const REF = /^([a-z0-9]+):([A-Z0-9_.]+)$/i;

const periodOf = (date: string): Date =>
  new Date(date.length === 7 ? `${date}-01` : date);

export class SnbSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    const match = REF.exec(ref);
    if (!match) return [];
    const [, cube, item] = match;
    const reply = await this.http.json(
      { url: `https://data.snb.ch/api/cube/${cube}/data/json/en` },
      replySchema,
    );
    const series = reply.timeseries.find((entry) =>
      entry.metadata.key.endsWith(`{${item}}`),
    );
    if (!series) return [];
    return series.values.flatMap((row) => {
      const period = periodOf(row.date);
      if (row.value === null || (since && period < since)) return [];
      return [{ period, value: row.value }];
    });
  }
}
