import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import { utcDate } from '../parse-values';
import type { SourceHttp } from '../source-http';

export const bojDescriptor: ConnectorDescriptor = {
  type: 'boj',
  label: 'Bank of Japan time-series data',
  kind: 'series',
  site: 'https://www.stat-search.boj.or.jp',
  fields: [],
  pollSeconds: 3600,
  minIntervalMs: 2000,
  publicationLagHours: 48,
  historyFrom: '2015-01-01',
  presets: [
    {
      ref: 'FM01/STRDCLUCON',
      name: 'Japan uncollateralized overnight call rate',
      subject: 'JPY',
      kind: 'short_rate',
      unit: '%',
    },
  ],
};

export const bojConfigSchema = z.object({});

const replySchema = z.object({
  RESULTSET: z.array(
    z.object({
      VALUES: z.object({
        SURVEY_DATES: z.array(z.number()),
        VALUES: z.array(z.number().nullable()),
      }),
    }),
  ),
  NEXTPOSITION: z.number().nullable().optional(),
});

const REF = /^([A-Z0-9]+)\/([A-Z0-9_]+)$/;
const SINCE_DEFAULT = new Date(Date.UTC(2015, 0, 1));

const surveyDate = (value: number): Date => {
  const text = String(value);
  return utcDate(
    Number(text.slice(0, 4)),
    Number(text.slice(4, 6)),
    text.length >= 8 ? Number(text.slice(6, 8)) : 1,
  );
};

const monthCode = (date: Date): string =>
  `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}`;

export class BojSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    const match = REF.exec(ref);
    if (!match) return [];
    const url = new URL('https://www.stat-search.boj.or.jp/api/v1/getDataCode');
    url.searchParams.set('format', 'json');
    url.searchParams.set('lang', 'en');
    url.searchParams.set('db', match[1] ?? '');
    url.searchParams.set('code', match[2] ?? '');
    url.searchParams.set('startDate', monthCode(since ?? SINCE_DEFAULT));
    const reply = await this.http.json({ url: url.toString() }, replySchema);
    const values = reply.RESULTSET[0]?.VALUES;
    if (!values) return [];
    return values.SURVEY_DATES.flatMap((date, index) => {
      const value = values.VALUES[index];
      if (value === null || value === undefined) return [];
      return [{ period: surveyDate(date), value }];
    });
  }
}
