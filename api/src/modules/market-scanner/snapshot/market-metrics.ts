import { median, rounded, shareBelow } from '../statistics';
import { DAY_MS, HOUR_MS, type PriceBar } from './price-bar';
import type { MarketMetrics, Period, PriceRange } from './snapshot.types';

const PERIOD_MS: Readonly<Record<Period, number>> = {
  hour: HOUR_MS,
  day: DAY_MS,
  week: 7 * DAY_MS,
  month: 30 * DAY_MS,
  quarter: 91 * DAY_MS,
  year: 365 * DAY_MS,
};

const HOUR_GAP_MS = 3 * HOUR_MS;
const DAY_GAP_MS = 5 * DAY_MS;
const SPARK_POINTS = 40;
const AVERAGES = [20, 50, 200] as const;
const RSI_LENGTH = 14;
const BREAKOUT_DAYS = 20;
const WINDOW_BARS = 24;
const MIN_WINDOWS = 20;

interface Series {
  bars: readonly PriceBar[];
  stepMs: number;
}

export interface MetricsInput {
  price: number;
  asOf: number;
  fine: Series;
  hours: Series;
  days: Series;
  usualDays: number;
}

const endOf = (series: Series, bar: PriceBar): number =>
  bar.time + series.stepMs;

const reachesBack = ({ fine, asOf }: MetricsInput): boolean =>
  (fine.bars[0]?.time ?? asOf) + fine.stepMs <= asOf - DAY_MS;

const sourceFor = (period: Period, input: MetricsInput): Series =>
  period === 'hour' || (period === 'day' && reachesBack(input))
    ? input.fine
    : period === 'quarter' || period === 'year'
      ? input.days
      : input.hours;

const indexAt = (series: Series, at: number): number => {
  let low = 0;
  let high = series.bars.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (endOf(series, series.bars[middle]) <= at) low = middle + 1;
    else high = middle;
  }
  return low - 1;
};

const sampled = (values: readonly number[]): number[] => {
  if (values.length <= SPARK_POINTS) return [...values];
  const step = (values.length - 1) / (SPARK_POINTS - 1);
  return Array.from(
    { length: SPARK_POINTS },
    (_, index) => values[Math.round(index * step)] ?? 0,
  );
};

const movement = (
  period: Period,
  input: MetricsInput,
): { change: number | null; spark: number[] } => {
  const series = sourceFor(period, input);
  const target = input.asOf - PERIOD_MS[period];
  const index = indexAt(series, target);
  const reference = series.bars[index];
  const gap = period === 'hour' ? HOUR_GAP_MS : DAY_GAP_MS;
  if (!reference || target - endOf(series, reference) > gap)
    return { change: null, spark: [] };
  return {
    change: rounded(input.price / reference.close - 1),
    spark: sampled([
      ...series.bars.slice(index).map((bar) => bar.close),
      input.price,
    ]).map((value) => Number(value.toPrecision(7))),
  };
};

const rangeOver = (period: Period, input: MetricsInput): PriceRange | null => {
  const series = period === 'year' ? input.days : input.hours;
  const from = input.asOf - PERIOD_MS[period];
  const first = series.bars[0];
  if (!first || first.time > from + DAY_GAP_MS) return null;
  const bars = series.bars.filter((bar) => endOf(series, bar) > from);
  if (bars.length < 2) return null;
  const high = Math.max(input.price, ...bars.map((bar) => bar.high));
  const low = Math.min(input.price, ...bars.map((bar) => bar.low));
  return high > low
    ? { high, low, place: rounded((input.price - low) / (high - low), 4) }
    : null;
};

const averageOf = (
  days: readonly PriceBar[],
  length: number,
  price: number,
): { value: number; distance: number } | null => {
  if (days.length < length) return null;
  const value =
    days.slice(-length).reduce((sum, bar) => sum + bar.close, 0) / length;
  return {
    value: Number(value.toPrecision(8)),
    distance: rounded(price / value - 1),
  };
};

const speedOf = (closes: readonly number[]): number | null => {
  if (closes.length < RSI_LENGTH * 3) return null;
  let up = 0;
  let down = 0;
  for (let index = 1; index < closes.length; index += 1) {
    const change = closes[index] - closes[index - 1];
    up += (Math.max(change, 0) - up) / RSI_LENGTH;
    down += (Math.max(-change, 0) - down) / RSI_LENGTH;
  }
  return up + down === 0 ? 50 : Math.round((100 * up) / (up + down));
};

const streakOf = (closes: readonly number[]): number => {
  let streak = 0;
  for (let index = closes.length - 1; index > 0; index -= 1) {
    const way = Math.sign(closes[index] - closes[index - 1]);
    if (way === 0 || (streak !== 0 && way !== Math.sign(streak))) break;
    streak += way;
  }
  return streak;
};

const breakoutOf = (
  days: readonly PriceBar[],
  price: number,
): 'up' | 'down' | null => {
  const past = days.slice(-BREAKOUT_DAYS);
  if (past.length < BREAKOUT_DAYS) return null;
  if (price > Math.max(...past.map((bar) => bar.high))) return 'up';
  if (price < Math.min(...past.map((bar) => bar.low))) return 'down';
  return null;
};

const agitationOf = (
  hours: readonly PriceBar[],
  usualDays: number,
): MarketMetrics['volatility'] => {
  const windows: number[] = [];
  for (
    let end = hours.length;
    end >= WINDOW_BARS && windows.length <= usualDays;
    end -= WINDOW_BARS
  ) {
    const window = hours.slice(end - WINDOW_BARS, end);
    windows.push(
      window.reduce((sum, bar) => sum + (bar.high - bar.low) / bar.close, 0) /
        WINDOW_BARS,
    );
  }
  const [current, ...past] = windows;
  const usual = median(past);
  if (current === undefined || !usual || past.length < MIN_WINDOWS) return null;
  return {
    hourly: rounded(current),
    usual: rounded(usual),
    ratio: rounded(current / usual, 3),
    rank: rounded(shareBelow(past, current), 3),
    days: past.length,
  };
};

export const metricsOf = (input: MetricsInput): MarketMetrics => {
  const { price, asOf } = input;
  const days = input.days.bars;
  const closes = days.map((bar) => bar.close);
  const moves = {
    hour: movement('hour', input),
    day: movement('day', input),
    week: movement('week', input),
    month: movement('month', input),
    quarter: movement('quarter', input),
    year: movement('year', input),
  };
  const [short, middle, long] = AVERAGES;
  return {
    price,
    asOf,
    changes: {
      hour: moves.hour.change,
      day: moves.day.change,
      week: moves.week.change,
      month: moves.month.change,
      quarter: moves.quarter.change,
      year: moves.year.change,
    },
    sparks: {
      hour: moves.hour.spark,
      day: moves.day.spark,
      week: moves.week.spark,
      month: moves.month.spark,
      quarter: moves.quarter.spark,
      year: moves.year.spark,
    },
    ranges: {
      day: rangeOver('day', input),
      week: rangeOver('week', input),
      month: rangeOver('month', input),
      year: rangeOver('year', input),
    },
    averages: {
      '20': averageOf(days, short, price),
      '50': averageOf(days, middle, price),
      '200': averageOf(days, long, price),
    },
    volatility: agitationOf(input.hours.bars, input.usualDays),
    speed: speedOf(closes),
    streak: streakOf(closes),
    breakout: breakoutOf(days, price),
  };
};
