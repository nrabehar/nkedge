import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import { isoDay, parseNumber } from '../parse-values';
import type { SourceHttp } from '../source-http';

export const bocDescriptor: ConnectorDescriptor = {
  type: 'boc',
  label: 'Bank of Canada Valet',
  kind: 'series',
  site: 'https://www.bankofcanada.ca/valet/docs',
  fields: [],
  pollSeconds: 3600,
  minIntervalMs: 1000,
  publicationLagHours: 48,
  historyFrom: '2015-01-01',
  presets: [
    {
      ref: 'V39079',
      name: 'Bank of Canada target for the overnight rate',
      subject: 'CAD',
      kind: 'policy_rate',
      unit: '%',
    },
    {
      ref: 'BD.CDN.2YR.DQ.YLD',
      name: 'Canada 2-year benchmark bond yield',
      subject: 'CAD',
      kind: 'yield',
      unit: '%',
    },
  ],
};

export const bocConfigSchema = z.object({});

const replySchema = z.object({
  observations: z.array(z.looseObject({ d: z.string() })),
});

const cellSchema = z.object({ v: z.string() });
const CODE = /^[A-Za-z0-9_.]+$/;

export class BocSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    if (!CODE.test(ref)) return [];
    const url = new URL(
      `https://www.bankofcanada.ca/valet/observations/${ref}/json`,
    );
    if (since) url.searchParams.set('start_date', isoDay(since));
    const reply = await this.http.json({ url: url.toString() }, replySchema);
    return reply.observations.flatMap((row) => {
      const cell = cellSchema.safeParse(row[ref]);
      const value = cell.success ? parseNumber(cell.data.v) : null;
      return value === null ? [] : [{ period: new Date(row.d), value }];
    });
  }
}
