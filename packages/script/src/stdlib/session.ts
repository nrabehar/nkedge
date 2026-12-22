import { BOOL, TEXT } from '../semantic/types';
import type { Value } from '../runtime/value';
import { optional, pure, required, type FunctionSpec } from './spec';

const SESSION = /^(\d{2})(\d{2})-(\d{2})(\d{2})$/;

export const isSession = (value: string): boolean => {
  const match = SESSION.exec(value);
  if (!match) return false;
  const [, fromHour, fromMinute, toHour, toMinute] = match.map(Number);
  return (
    (fromHour ?? 99) < 24 &&
    (toHour ?? 99) < 25 &&
    (fromMinute ?? 99) < 60 &&
    (toMinute ?? 99) < 60
  );
};

const OFFSET = /^(?:UTC|GMT)([+-])(\d{1,2})(?::?(\d{2}))?$/;

const offsetMinutes = (timezone: string): number | undefined => {
  if (timezone === 'UTC' || timezone === 'GMT') return 0;
  const match = OFFSET.exec(timezone);
  if (!match) return undefined;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '-' ? -minutes : minutes;
};

const formatters = new Map<string, Intl.DateTimeFormat>();

const minutesOfDay = (time: number, timezone: string): number => {
  const fixed = offsetMinutes(timezone);
  if (fixed !== undefined) {
    return (((Math.floor(time / 60_000) + fixed) % 1440) + 1440) % 1440;
  }
  let formatter = formatters.get(timezone);
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      });
    } catch {
      formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'UTC',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      });
    }
    formatters.set(timezone, formatter);
  }
  const parts = formatter.formatToParts(new Date(time));
  const read = (type: string): number =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return read('hour') * 60 + read('minute');
};

const inSessionAt = (
  session: Value,
  time: number,
  timezone: string,
): boolean => {
  if (typeof session !== 'string') return false;
  const match = SESSION.exec(session);
  if (!match || !isSession(session)) return false;
  const start = Number(match[1]) * 60 + Number(match[2]);
  const end = Number(match[3]) * 60 + Number(match[4]);
  const now = minutesOfDay(time, timezone);
  return start <= end ? now >= start && now < end : now >= start || now < end;
};

export const sessionFunctions: readonly FunctionSpec[] = [
  {
    name: 'inSession',
    category: 'time',
    summary:
      'True when the bar opens inside a session such as 0930-1600. Read in the timezone given as a second argument (America/New_York, UTC+5:30) or, by default, the timezone of the symbol',
    params: [
      required('session', TEXT, 'param'),
      optional('timezone', TEXT, 'param'),
    ],
    returns: BOOL,
    result: 'bar',
    stateful: false,
    create: pure((args, context) => {
      const time = context.runtime.candles[context.bar]?.time ?? 0;
      const zone = args[1];
      return inSessionAt(
        args[0],
        time,
        typeof zone === 'string' && zone !== ''
          ? zone
          : context.runtime.symbol.timezone,
      );
    }),
  },
];
