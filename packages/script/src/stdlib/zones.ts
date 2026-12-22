const OFFSET = /^(?:UTC|GMT)([+-])(\d{1,2})(?::?(\d{2}))?$/;

const fixedOffset = (timezone: string): number | undefined => {
  if (timezone === 'UTC' || timezone === 'GMT') return 0;
  const match = OFFSET.exec(timezone);
  if (!match) return undefined;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '-' ? -minutes : minutes;
};

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

const formatterFor = (timezone: string): Intl.DateTimeFormat => {
  const known = formatters.get(timezone);
  if (known) return known;
  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
    weekday: 'short',
  };
  let made: Intl.DateTimeFormat;
  try {
    made = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: timezone });
  } catch {
    made = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' });
  }
  formatters.set(timezone, made);
  return made;
};

const WEEKDAYS: readonly string[] = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

const partsFromDate = (date: Date): ZonedParts => ({
  year: date.getUTCFullYear(),
  month: date.getUTCMonth() + 1,
  day: date.getUTCDate(),
  hour: date.getUTCHours(),
  minute: date.getUTCMinutes(),
  second: date.getUTCSeconds(),
  weekday: ((date.getUTCDay() + 6) % 7) + 1,
});

export const zonedParts = (time: number, timezone: string): ZonedParts => {
  const fixed = fixedOffset(timezone);
  if (fixed !== undefined)
    return partsFromDate(new Date(time + fixed * 60_000));
  const found = formatterFor(timezone).formatToParts(new Date(time));
  const read = (type: string): number =>
    Number(found.find((part) => part.type === type)?.value ?? 0);
  const name = found.find((part) => part.type === 'weekday')?.value ?? 'Mon';
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
    weekday: WEEKDAYS.indexOf(name) + 1,
  };
};

export const minutesOfDay = (time: number, timezone: string): number => {
  const parts = zonedParts(time, timezone);
  return parts.hour * 60 + parts.minute;
};

const offsetAt = (time: number, timezone: string): number => {
  const parts = zonedParts(time, timezone);
  const shown = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return Math.round((shown - Math.floor(time / 1000) * 1000) / 60_000);
};

export const zonedTime = (
  parts: Pick<
    ZonedParts,
    'year' | 'month' | 'day' | 'hour' | 'minute' | 'second'
  >,
  timezone: string,
): number => {
  const naive = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const fixed = fixedOffset(timezone);
  if (fixed !== undefined) return naive - fixed * 60_000;
  const first = naive - offsetAt(naive, timezone) * 60_000;
  return naive - offsetAt(first, timezone) * 60_000;
};

export const weekOfYear = (parts: ZonedParts): number => {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const diff = (date.getTime() - firstThursday.getTime()) / 86_400_000;
  return 1 + Math.round((diff - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
};

export const dayOfYear = (parts: ZonedParts): number =>
  Math.round(
    (Date.UTC(parts.year, parts.month - 1, parts.day) -
      Date.UTC(parts.year, 0, 1)) /
      86_400_000,
  ) + 1;
