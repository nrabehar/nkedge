import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import { parseCsv, parseNumber, parseUsDate } from '../parse-values';
import type { SourceHttp } from '../source-http';

export const treasuryDescriptor: ConnectorDescriptor = {
  type: 'us-treasury',
  label: 'US Treasury daily par yield curve',
  kind: 'series',
  site: 'https://home.treasury.gov/resource-center/data-chart-center/interest-rates',
  fields: [],
  pollSeconds: 3600,
  minIntervalMs: 2000,
  publicationLagHours: 24,
  historyFrom: '2015-01-01',
  presets: [
    {
      ref: '2 Yr',
      name: 'US Treasury 2-year par yield',
      subject: 'USD',
      kind: 'yield',
      unit: '%',
    },
    {
      ref: '10 Yr',
      name: 'US Treasury 10-year par yield',
      subject: 'USD',
      kind: 'yield',
      unit: '%',
    },
  ],
};

export const treasuryConfigSchema = z.object({});

const SINCE_DEFAULT = new Date(Date.UTC(2015, 0, 1));

export class TreasurySeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    const first = (since ?? SINCE_DEFAULT).getUTCFullYear();
    const last = new Date().getUTCFullYear();
    const observations: Observation[] = [];
    for (let year = first; year <= last; year++) {
      observations.push(...(await this.year(ref, year)));
    }
    return since
      ? observations.filter((item) => item.period >= since)
      : observations;
  }

  private async year(ref: string, year: number): Promise<Observation[]> {
    const url = new URL(
      `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${year}/all`,
    );
    url.searchParams.set('type', 'daily_treasury_yield_curve');
    url.searchParams.set('field_tdr_date_value', String(year));
    url.searchParams.set('_format', 'csv');
    const [header, ...rows] = parseCsv(
      await this.http.text({ url: url.toString() }),
    );
    const column = header?.indexOf(ref) ?? -1;
    if (column < 1) return [];
    return rows.flatMap((row) => {
      const period = parseUsDate(row[0] ?? '');
      const value = parseNumber(row[column]);
      return period && value !== null ? [{ period, value }] : [];
    });
  }
}
