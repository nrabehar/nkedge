import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import { parseCsv, parseNumber } from '../parse-values';
import type { SourceHttp } from '../source-http';

export const boeDescriptor: ConnectorDescriptor = {
  type: 'boe',
  label: 'Bank of England database',
  kind: 'series',
  site: 'https://www.bankofengland.co.uk/boeapps/database/',
  fields: [],
  pollSeconds: 3600,
  minIntervalMs: 2000,
  publicationLagHours: 48,
  historyFrom: '2015-01-01',
  presets: [
    {
      ref: 'IUDBEDR',
      name: 'Bank Rate',
      subject: 'GBP',
      kind: 'policy_rate',
      unit: '%',
    },
    {
      ref: 'IUDSNPY',
      name: 'UK 2-year nominal gilt yield',
      subject: 'GBP',
      kind: 'yield',
      unit: '%',
    },
  ],
};

export const boeConfigSchema = z.object({});

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const boeDay = (date: Date): string =>
  `${String(date.getUTCDate()).padStart(2, '0')}/${MONTHS[date.getUTCMonth()]}/${date.getUTCFullYear()}`;

const parseBoeDate = (text: string): Date | undefined => {
  const [day, month, year] = text.split(' ');
  const index = MONTHS.indexOf(month ?? '');
  if (index < 0) return undefined;
  return new Date(Date.UTC(Number(year), index, Number(day)));
};

const SINCE_DEFAULT = new Date(Date.UTC(2015, 0, 1));
const CODE = /^[A-Z0-9]+$/;

export class BoeSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    if (!CODE.test(ref)) return [];
    const url = new URL(
      'https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp',
    );
    url.searchParams.set('csv.x', 'yes');
    url.searchParams.set('Datefrom', boeDay(since ?? SINCE_DEFAULT));
    url.searchParams.set('Dateto', 'now');
    url.searchParams.set('SeriesCodes', ref);
    url.searchParams.set('CSVF', 'TN');
    url.searchParams.set('UsingCodes', 'Y');
    url.searchParams.set('VPD', 'Y');
    url.searchParams.set('VFD', 'N');
    const rows = parseCsv(await this.http.text({ url: url.toString() }));
    return rows.slice(1).flatMap(([day, cell]) => {
      const period = parseBoeDate(day ?? '');
      const value = parseNumber(cell);
      return period && value !== null ? [{ period, value }] : [];
    });
  }
}
