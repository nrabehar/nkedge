import { z } from 'zod';

import type {
  CalendarConnector,
  CalendarEvent,
  ConnectorDescriptor,
  Importance,
} from '../connector-types';
import { economyOf } from '../economies';
import { parseQuantity } from '../parse-values';
import type { SourceHttp } from '../source-http';

export const forexFactoryCalendarDescriptor: ConnectorDescriptor = {
  type: 'forexfactory-calendar',
  label: 'Forex Factory weekly calendar (consensus only)',
  kind: 'calendar',
  site: 'https://www.forexfactory.com/calendar',
  fields: [],
  pollSeconds: 900,
  minIntervalMs: 300_000,
  publicationLagHours: 0,
};

export const forexFactoryCalendarConfigSchema = z.object({});

const eventSchema = z.object({
  title: z.string(),
  country: z.string(),
  date: z.string(),
  impact: z.string(),
  forecast: z.string().optional(),
  previous: z.string().optional(),
});

const IMPACT: Readonly<Record<string, Importance>> = {
  Holiday: 0,
  Low: 1,
  Medium: 2,
  High: 3,
};

const toEvent = (
  row: z.infer<typeof eventSchema>,
): CalendarEvent | undefined => {
  const subject = economyOf(row.country);
  if (!subject || row.impact === 'Holiday') return undefined;
  const scheduledAt = new Date(row.date);
  const code = `${subject}:${row.title}`;
  return {
    externalId: `${code}@${scheduledAt.toISOString()}`,
    code,
    title: row.title,
    subject,
    importance: IMPACT[row.impact] ?? 0,
    scheduledAt,
    period: null,
    unit: row.forecast?.endsWith('%') ? '%' : null,
    actual: null,
    forecast: parseQuantity(row.forecast),
    previous: parseQuantity(row.previous),
  };
};

export class ForexFactoryCalendar implements CalendarConnector {
  readonly kind = 'calendar';
  readonly maxWindowDays = 31;

  constructor(private readonly http: SourceHttp) {}

  async events(from: Date, to: Date): Promise<CalendarEvent[]> {
    const rows = await this.http.json(
      { url: 'https://nfs.faireconomy.media/ff_calendar_thisweek.json' },
      z.array(eventSchema),
    );
    return rows
      .flatMap((row) => toEvent(row) ?? [])
      .filter((event) => event.scheduledAt >= from && event.scheduledAt < to);
  }
}
