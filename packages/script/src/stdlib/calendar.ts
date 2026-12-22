import { isMissing, MISSING, toNumber, type Value } from '../runtime/value';
import { INT, NUMBER, TEXT } from '../semantic/types';
import type { CallContext } from '../runtime/context';
import { optional, pure, required, type FunctionSpec } from './spec';
import {
  dayOfYear,
  weekOfYear,
  zonedParts,
  zonedTime,
  type ZonedParts,
} from './zones';

const when = (args: readonly Value[], context: CallContext): number => {
  const given = args[0];
  if (typeof given === 'number' && !Number.isNaN(given)) return given;
  return context.runtime.candles[context.bar]?.time ?? MISSING;
};

const zoneOf = (value: Value | undefined, context: CallContext): string =>
  typeof value === 'string' && value !== ''
    ? value
    : context.runtime.symbol.timezone;

const part = (
  name: string,
  summary: string,
  read: (parts: ZonedParts) => number,
): FunctionSpec => ({
  name,
  category: 'time',
  summary,
  params: [optional('time', NUMBER), optional('timezone', TEXT, 'param')],
  returns: INT,
  result: 'bar',
  stateful: false,
  create: pure((args, context) => {
    const time = when(args, context);
    return Number.isNaN(time)
      ? MISSING
      : read(zonedParts(time, zoneOf(args[1], context)));
  }),
});

const pad = (value: number, size = 2): string =>
  String(value).padStart(size, '0');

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
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const TOKEN = /yyyy|yy|MMM|MM|ddd|dd|HH|mm|ss/g;

const render = (pattern: string, parts: ZonedParts): string =>
  pattern.replace(TOKEN, (token) => {
    switch (token) {
      case 'yyyy':
        return pad(parts.year, 4);
      case 'yy':
        return pad(parts.year % 100);
      case 'MMM':
        return MONTHS[parts.month - 1] ?? '';
      case 'MM':
        return pad(parts.month);
      case 'ddd':
        return DAYS[parts.weekday - 1] ?? '';
      case 'dd':
        return pad(parts.day);
      case 'HH':
        return pad(parts.hour);
      case 'mm':
        return pad(parts.minute);
      default:
        return pad(parts.second);
    }
  });

export const calendarFunctions: FunctionSpec[] = [
  part('year', 'Year of a time, read in a timezone', (parts) => parts.year),
  part('month', 'Month of a time, 1 to 12', (parts) => parts.month),
  part('dayOfMonth', 'Day of the month of a time', (parts) => parts.day),
  part(
    'dayOfWeek',
    'Day of the week of a time, 1 for Monday to 7 for Sunday',
    (parts) => parts.weekday,
  ),
  part('dayOfYear', 'Day of the year of a time, from 1', dayOfYear),
  part('weekOfYear', 'ISO week number of a time', weekOfYear),
  part('hour', 'Hour of a time, 0 to 23', (parts) => parts.hour),
  part('minute', 'Minute of a time', (parts) => parts.minute),
  part('second', 'Second of a time', (parts) => parts.second),
  {
    name: 'timestamp',
    category: 'time',
    summary: 'The time, in milliseconds, of a date and hour read in a timezone',
    params: [
      required('year', INT),
      required('month', INT),
      required('day', INT),
      optional('hour', INT),
      optional('minute', INT),
      optional('second', INT),
      optional('timezone', TEXT, 'param'),
    ],
    returns: NUMBER,
    result: 'bar',
    stateful: false,
    create: pure((args, context) => {
      const number = (index: number, fallback: number): number =>
        isMissing(args[index]) ? fallback : toNumber(args[index]);
      const parts = {
        year: number(0, 1970),
        month: number(1, 1),
        day: number(2, 1),
        hour: number(3, 0),
        minute: number(4, 0),
        second: number(5, 0),
      };
      return Object.values(parts).some((item) => Number.isNaN(item))
        ? MISSING
        : zonedTime(parts, zoneOf(args[6], context));
    }),
  },
  {
    name: 'formatTime',
    category: 'time',
    summary:
      'A time as text with a pattern made of yyyy, yy, MMM, MM, ddd, dd, HH, mm and ss',
    params: [
      required('time', NUMBER),
      required('pattern', TEXT, 'param'),
      optional('timezone', TEXT, 'param'),
    ],
    returns: TEXT,
    result: 'bar',
    stateful: false,
    create: pure((args, context) => {
      const time = toNumber(args[0]);
      return Number.isNaN(time) || typeof args[1] !== 'string'
        ? MISSING
        : render(args[1], zonedParts(time, zoneOf(args[2], context)));
    }),
  },
];
