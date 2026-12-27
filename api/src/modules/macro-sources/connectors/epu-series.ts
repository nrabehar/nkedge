import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import { parseCsv, parseNumber, utcDate } from '../parse-values';
import type { SourceHttp } from '../source-http';

export const epuDescriptor: ConnectorDescriptor = {
  type: 'epu',
  label: 'Economic policy uncertainty (Baker, Bloom & Davis)',
  kind: 'series',
  site: 'https://www.policyuncertainty.com/us_daily.html',
  fields: [],
  pollSeconds: 21600,
  minIntervalMs: 5000,
  publicationLagHours: 48,
  historyFrom: '2015-01-01',
  presets: [
    {
      ref: 'US_DAILY',
      name: 'US daily economic policy uncertainty',
      subject: 'USD',
      kind: 'uncertainty',
      unit: 'index',
    },
  ],
};

export const epuConfigSchema = z.object({});

const FILES: Record<string, string> = {
  US_DAILY: 'https://www.policyuncertainty.com/media/All_Daily_Policy_Data.csv',
};

const epuRows = (text: string, since: Date | undefined): Observation[] =>
  parseCsv(text).flatMap((row) => {
    const [day, month, year] = row.slice(0, 3).map(Number);
    const value = parseNumber(row[3]);
    if (!day || !month || !year || value === null) return [];
    const period = utcDate(year, month, day);
    if (since && period < since) return [];
    return [{ period, value }];
  });

export class EpuSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    const url = FILES[ref];
    if (!url) return [];
    return epuRows(await this.http.text({ url }), since);
  }
}
