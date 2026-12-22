import { BOOL, TEXT } from '../semantic/types';
import type { Value } from '../runtime/value';
import { pure, required, type FunctionSpec } from './spec';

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

const formatters = new Map<string, Intl.DateTimeFormat>();

const minutesOfDay = (time: number, timezone: string): number => {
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
      'True when the bar opens inside a session such as 0930-1600, read in the timezone of the symbol',
    params: [required('session', TEXT, 'param')],
    returns: BOOL,
    result: 'bar',
    stateful: false,
    create: pure((args, context) => {
      const time = context.runtime.candles[context.bar]?.time ?? 0;
      return inSessionAt(args[0], time, context.runtime.symbol.timezone);
    }),
  },
];
