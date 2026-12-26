import { z } from 'zod';

import type {
  CalendarConnector,
  CalendarEvent,
  ConnectorDescriptor,
  Importance,
} from '../connector-types';
import { economyOf } from '../economies';
import { isoDay } from '../parse-values';
import type { SourceHttp } from '../source-http';

const DAY_MS = 86_400_000;

export const biquoteCalendarDescriptor: ConnectorDescriptor = {
  type: 'biquote-calendar',
  label: 'Biquote economic calendar',
  kind: 'calendar',
  site: 'https://biquote.io',
  fields: [],
  pollSeconds: 300,
  minIntervalMs: 1500,
  publicationLagHours: 0,
  liveActuals: true,
  historyFrom: '2026-10-01',
};

export const biquoteCalendarConfigSchema = z.object({});

const nullableNumber = z.number().nullable().optional();

const eventSchema = z.object({
  id: z.string(),
  eventId: z.string(),
  time: z.string(),
  period: z.string().nullable().optional(),
  currency: z.string(),
  name: z.string(),
  importance: z.string(),
  type: z.string(),
  unit: z.string().nullable().optional(),
  actual: nullableNumber,
  forecast: nullableNumber,
  previous: nullableNumber,
  revisedPrevious: nullableNumber,
});

const IMPORTANCE: Readonly<Record<string, Importance>> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
};

const toEvent = (
  row: z.infer<typeof eventSchema>,
): CalendarEvent | undefined => {
  const subject = economyOf(row.currency);
  if (!subject || row.type === 'holiday') return undefined;
  return {
    externalId: row.id,
    code: row.eventId,
    title: row.name,
    subject,
    importance: IMPORTANCE[row.importance] ?? 0,
    scheduledAt: new Date(row.time),
    period: row.period ? row.period.slice(0, 10) : null,
    unit: row.unit && row.unit !== 'none' ? row.unit : null,
    actual: row.actual ?? null,
    forecast: row.forecast ?? null,
    previous: row.revisedPrevious ?? row.previous ?? null,
  };
};

export class BiquoteCalendar implements CalendarConnector {
  readonly kind = 'calendar';
  readonly maxWindowDays = 1;

  constructor(private readonly http: SourceHttp) {}

  async events(from: Date, to: Date): Promise<CalendarEvent[]> {
    const url = new URL('https://biquote.io/api/calendar');
    const first = isoDay(from);
    const last = isoDay(to);
    url.searchParams.set('from', first);
    url.searchParams.set(
      'to',
      last === first ? isoDay(new Date(from.getTime() + DAY_MS)) : last,
    );
    const rows = await this.http.json(
      { url: url.toString() },
      z.array(eventSchema),
    );
    return rows.flatMap((row) => toEvent(row) ?? []);
  }
}
