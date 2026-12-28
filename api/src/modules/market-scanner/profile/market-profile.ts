import { coinFlipChance, median, rounded } from '../statistics';
import { DAY_MS, HOUR_MS, type PriceBar } from '../snapshot/price-bar';
import type { MarketProfile, MonthHabit, Weekday } from './profile.types';

const HOURS_PER_WEEK = 168;
const HOURS_PER_DAY = 24;
const SCHEDULE_WEEKS = 8;
const WEEK_MS = 7 * DAY_MS;
const EPOCH_OFFSET_MS = 4 * DAY_MS;
const PRESENT_SHARE = 0.5;
const LUCK_LIMIT = 0.05;
const MIN_YEARS = 5;
const RECENT_DAYS = 60;

export const hourOfWeek = (time: number): number =>
  Math.floor((((time - EPOCH_OFFSET_MS) % WEEK_MS) + WEEK_MS) / HOUR_MS) %
  HOURS_PER_WEEK;

export const openHoursOf = (hours: readonly PriceBar[]): number[] => {
  const last = hours.at(-1);
  if (!last) return [];
  const from = last.time - SCHEDULE_WEEKS * WEEK_MS;
  const counts = new Map<number, number>();
  for (const bar of hours) {
    if (bar.time <= from) continue;
    const slot = hourOfWeek(bar.time);
    counts.set(slot, (counts.get(slot) ?? 0) + 1);
  }
  return [...counts]
    .filter(([, count]) => count >= SCHEDULE_WEEKS * PRESENT_SHARE)
    .map(([slot]) => slot)
    .toSorted((a, b) => a - b);
};

const rangeOf = (bar: PriceBar): number => (bar.high - bar.low) / bar.open;

const hourHabits = (hours: readonly PriceBar[]): MarketProfile['hours'] =>
  Array.from({ length: HOURS_PER_DAY }, (_, hour) => {
    const ranges = hours
      .filter((bar) => new Date(bar.time).getUTCHours() === hour)
      .map(rangeOf);
    const typical = median(ranges);
    return {
      hour,
      cases: ranges.length,
      range: typical === null ? null : rounded(typical),
    };
  });

const weekdayHabits = (days: readonly PriceBar[]): Weekday[] => {
  const groups = new Map<number, { up: number; ranges: number[] }>();
  for (const [index, bar] of days.entries()) {
    const before = days[index - 1];
    if (!before) continue;
    const day = new Date(bar.time).getUTCDay();
    const group = groups.get(day) ?? { up: 0, ranges: [] };
    if (bar.close > before.close) group.up += 1;
    group.ranges.push(rangeOf(bar));
    groups.set(day, group);
  }
  return [...groups]
    .map(([day, { up, ranges }]) => ({
      day,
      cases: ranges.length,
      up,
      range: rounded(median(ranges) ?? 0),
      clear:
        coinFlipChance(up, ranges.length) <
        LUCK_LIMIT / Math.max(groups.size, 1),
    }))
    .toSorted((a, b) => a.day - b.day);
};

const monthKey = (time: number): number => {
  const date = new Date(time);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};

export const monthHabits = (
  closes: readonly { time: number; close: number }[],
  now: number,
): MonthHabit[] => {
  const ends = new Map<number, number>();
  for (const { time, close } of closes) ends.set(monthKey(time), close);
  const current = monthKey(now);
  const moves = new Map<number, number[]>();
  for (const [key, close] of ends) {
    const before = ends.get(key - 1);
    if (before === undefined || before <= 0 || key >= current) continue;
    const month = key % 12;
    moves.set(month, [...(moves.get(month) ?? []), close / before - 1]);
  }
  return Array.from({ length: 12 }, (_, month) => {
    const list = moves.get(month) ?? [];
    const up = list.filter((move) => move > 0).length;
    return {
      month,
      years: list.length,
      up,
      typical: rounded(median(list) ?? 0),
      best: rounded(Math.max(0, ...list)),
      worst: rounded(Math.min(0, ...list)),
      clear:
        list.length >= MIN_YEARS &&
        coinFlipChance(up, list.length) < LUCK_LIMIT / 12,
    };
  });
};

export const profileOf = (
  hours: readonly PriceBar[],
  days: readonly PriceBar[],
  now: number,
): MarketProfile => {
  const typicalDay = median(days.slice(-RECENT_DAYS).map(rangeOf));
  const [first] = days;
  return {
    openHours: openHoursOf(hours),
    dayRange: typicalDay === null ? null : rounded(typicalDay),
    hours: hourHabits(hours),
    hoursFrom: hours[0]?.time ?? null,
    weekdays: weekdayHabits(days.slice(-Math.min(days.length, 780))),
    months: monthHabits(days, now),
    monthsFrom: first?.time ?? null,
  };
};
