import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import { isoDay } from '../parse-values';
import type { SourceHttp } from '../source-http';

export const nyFedDescriptor: ConnectorDescriptor = {
  type: 'nyfed',
  label: 'New York Fed reference rates',
  kind: 'series',
  site: 'https://markets.newyorkfed.org/static/docs/markets-api.html',
  fields: [],
  pollSeconds: 3600,
  minIntervalMs: 1000,
  publicationLagHours: 96,
  historyFrom: '2018-04-03',
  presets: [
    {
      ref: 'unsecured/effr',
      name: 'Effective federal funds rate',
      subject: 'USD',
      kind: 'policy_rate',
      unit: '%',
    },
    {
      ref: 'secured/sofr',
      name: 'Secured overnight financing rate',
      subject: 'USD',
      kind: 'short_rate',
      unit: '%',
    },
  ],
};

export const nyFedConfigSchema = z.object({});

const replySchema = z.object({
  refRates: z.array(
    z.object({ effectiveDate: z.string(), percentRate: z.number() }),
  ),
});

const REF = /^(secured|unsecured)\/([a-z]+)$/;
const SINCE_DEFAULT = new Date(Date.UTC(2018, 3, 3));

export class NyFedSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    if (!REF.test(ref)) return [];
    const url = new URL(
      `https://markets.newyorkfed.org/api/rates/${ref}/search.json`,
    );
    url.searchParams.set('startDate', isoDay(since ?? SINCE_DEFAULT));
    url.searchParams.set('endDate', isoDay(new Date()));
    const reply = await this.http.json({ url: url.toString() }, replySchema);
    return reply.refRates.map((row) => ({
      period: new Date(row.effectiveDate),
      value: row.percentRate,
    }));
  }
}
