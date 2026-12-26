import { z } from 'zod';

import type {
  CalendarConnector,
  CalendarEvent,
  ConnectorDescriptor,
  Importance,
} from '../connector-types';
import { economyOf } from '../economies';
import type { SourceHttp } from '../source-http';

export const tradingViewCalendarDescriptor: ConnectorDescriptor = {
  type: 'tradingview-calendar',
  label: 'TradingView economic calendar',
  kind: 'calendar',
  site: 'https://www.tradingview.com/economic-calendar/',
  fields: [
    {
      key: 'countries',
      label: 'Countries (ISO codes, comma separated)',
      secret: false,
      required: false,
      default: 'US,EU,GB,JP,CH,CA,AU,NZ,CN,DE',
    },
  ],
  pollSeconds: 300,
  minIntervalMs: 2000,
  publicationLagHours: 0,
  liveActuals: true,
  historyFrom: '2019-01-01',
};

export const tradingViewCalendarConfigSchema = z.object({
  countries: z
    .string()
    .regex(/^[A-Z]{2}(,[A-Z]{2})*$/)
    .default('US,EU,GB,JP,CH,CA,AU,NZ,CN,DE'),
});
type TradingViewCalendarConfig = z.infer<
  typeof tradingViewCalendarConfigSchema
>;

const nullableNumber = z.number().nullable().optional();

const eventSchema = z.object({
  id: z.string(),
  title: z.string(),
  country: z.string(),
  indicator: z.string().nullable().optional(),
  ticker: z.string().nullable().optional(),
  date: z.string(),
  period: z.string().nullable().optional(),
  unit: z.string().nullable().optional(),
  importance: z.number(),
  actual: nullableNumber,
  forecast: nullableNumber,
  previous: nullableNumber,
});
const replySchema = z.object({
  status: z.literal('ok'),
  result: z.array(eventSchema),
});

const importanceOf = (value: number): Importance => {
  if (value >= 1) return 3;
  if (value === 0) return 2;
  return 1;
};

const toEvent = (
  row: z.infer<typeof eventSchema>,
): CalendarEvent | undefined => {
  const subject = economyOf(row.country);
  if (!subject) return undefined;
  return {
    externalId: row.id,
    code: row.ticker ?? `${row.country}:${row.indicator ?? row.title}`,
    title: row.title,
    subject,
    importance: importanceOf(row.importance),
    scheduledAt: new Date(row.date),
    period: row.period ?? null,
    unit: row.unit ?? null,
    actual: row.actual ?? null,
    forecast: row.forecast ?? null,
    previous: row.previous ?? null,
  };
};

export class TradingViewCalendar implements CalendarConnector {
  readonly kind = 'calendar';
  readonly maxWindowDays = 10;

  constructor(
    private readonly config: TradingViewCalendarConfig,
    private readonly http: SourceHttp,
  ) {}

  async events(from: Date, to: Date): Promise<CalendarEvent[]> {
    const url = new URL('https://economic-calendar.tradingview.com/events');
    url.searchParams.set('from', from.toISOString());
    url.searchParams.set('to', to.toISOString());
    url.searchParams.set('countries', this.config.countries);
    const reply = await this.http.json(
      {
        url: url.toString(),
        headers: { origin: 'https://www.tradingview.com' },
      },
      replySchema,
    );
    return reply.result.flatMap((row) => toEvent(row) ?? []);
  }
}
