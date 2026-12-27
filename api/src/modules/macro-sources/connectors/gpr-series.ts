import { read, utils } from 'xlsx';
import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import { utcDate } from '../parse-values';
import type { SourceHttp } from '../source-http';

export const gprDescriptor: ConnectorDescriptor = {
  type: 'gpr',
  label: 'Geopolitical risk index (Caldara & Iacoviello)',
  kind: 'series',
  site: 'https://www.matteoiacoviello.com/gpr.htm',
  fields: [],
  pollSeconds: 21600,
  minIntervalMs: 5000,
  publicationLagHours: 168,
  historyFrom: '2015-01-01',
  presets: [
    {
      ref: 'GPRD',
      name: 'Daily geopolitical risk',
      subject: 'GLOBAL',
      kind: 'uncertainty',
      unit: 'index',
    },
    {
      ref: 'GPRD_ACT',
      name: 'Daily geopolitical acts',
      subject: 'GLOBAL',
      kind: 'uncertainty',
      unit: 'index',
    },
    {
      ref: 'GPRD_THREAT',
      name: 'Daily geopolitical threats',
      subject: 'GLOBAL',
      kind: 'uncertainty',
      unit: 'index',
    },
  ],
};

export const gprConfigSchema = z.object({});

const GPR_URL =
  'https://www.matteoiacoviello.com/gpr_files/data_gpr_daily_recent.xls';
const COLUMN = /^GPRD(_ACT|_THREAT)?$/;
const DAY = /^(\d{4})(\d{2})(\d{2})$/;

const parseDay = (value: unknown): Date | undefined => {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const match = DAY.exec(String(value).trim());
  if (!match) return undefined;
  return utcDate(Number(match[1]), Number(match[2]), Number(match[3]));
};

const gprRows = (
  bytes: Uint8Array,
  ref: string,
  since: Date | undefined,
): Observation[] => {
  const book = read(bytes, { type: 'array' });
  const name = book.SheetNames[0];
  const sheet = name ? book.Sheets[name] : undefined;
  if (!sheet) return [];
  const rows = utils.sheet_to_json<Record<string, unknown>>(sheet, {
    raw: true,
  });
  return rows.flatMap((row) => {
    const period = parseDay(row.DAY);
    const value = row[ref];
    if (
      !period ||
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      (since && period < since)
    ) {
      return [];
    }
    return [{ period, value }];
  });
};

export class GprSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    if (!COLUMN.test(ref)) return [];
    const bytes = await this.http.bytes({ url: GPR_URL });
    return gprRows(bytes, ref, since);
  }
}
