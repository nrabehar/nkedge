export interface Timeframe {
  readonly text: string;
  readonly seconds: number;
  readonly months: number;
}

const SECONDS_PER_UNIT: Readonly<Record<string, number>> = {
  s: 1,
  m: 60,
  H: 3600,
  h: 3600,
  D: 86_400,
  d: 86_400,
  W: 604_800,
  w: 604_800,
};

const NOMINAL_MONTH = 2_592_000;
const WEEK_ORIGIN = 4 * 86_400_000;
const FORM = /^(\d{1,4})([smHhDdWwM])$/;

export const frameKey = (timeframe: Timeframe): number =>
  timeframe.months > 0 ? -timeframe.months : timeframe.seconds;

export const parseTimeframe = (text: string): Timeframe | undefined => {
  const match = FORM.exec(text.trim());
  if (!match) return undefined;
  const count = Number(match[1]);
  const unit = match[2] ?? '';
  if (count < 1) return undefined;
  if (unit === 'M') {
    return { text: `${count}M`, seconds: count * NOMINAL_MONTH, months: count };
  }
  const seconds = SECONDS_PER_UNIT[unit];
  if (seconds === undefined) return undefined;
  return { text: `${count}${unit}`, seconds: count * seconds, months: 0 };
};

const monthIndex = (time: number): number => {
  const date = new Date(time);
  return (date.getUTCFullYear() - 1970) * 12 + date.getUTCMonth();
};

const monthStart = (index: number): number =>
  Date.UTC(1970 + Math.floor(index / 12), ((index % 12) + 12) % 12, 1);

export const bucketStart = (time: number, timeframe: Timeframe): number => {
  if (timeframe.months > 0) {
    const index = monthIndex(time);
    return monthStart(Math.floor(index / timeframe.months) * timeframe.months);
  }
  const span = timeframe.seconds * 1000;
  if (timeframe.seconds % 604_800 === 0) {
    return Math.floor((time - WEEK_ORIGIN) / span) * span + WEEK_ORIGIN;
  }
  return Math.floor(time / span) * span;
};

export const bucketEnd = (start: number, timeframe: Timeframe): number => {
  if (timeframe.months > 0) {
    const date = new Date(start);
    return Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + timeframe.months,
      1,
    );
  }
  return start + timeframe.seconds * 1000;
};
