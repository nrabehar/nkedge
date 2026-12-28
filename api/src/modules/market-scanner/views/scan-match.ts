import type { ScannerSettings } from '../settings/scanner-settings';
import type { MarketRow, NextRelease } from '../scanner.types';
import type { Condition, ScanQuery } from './conditions';

export type ScanAnswer = 'yes' | 'no' | 'unknown';

type Limits = Pick<
  ScannerSettings,
  'calmPercent' | 'livelyPercent' | 'nearPercent'
>;

const HOUR_MS = 3_600_000;
const PERCENT = 100;
const FAST = 70;
const SLOW = 30;

const answer = (value: boolean | null | undefined): ScanAnswer =>
  value === null || value === undefined ? 'unknown' : value ? 'yes' : 'no';

const releaseWithin = (next: NextRelease | null, hours: number, now: number) =>
  next !== null && Date.parse(next.scheduledAt) - now <= hours * HOUR_MS;

const holds = (
  row: MarketRow,
  condition: Condition,
  limits: Limits,
  now: number,
): boolean | null | undefined => {
  if (condition.kind === 'type') return condition.types.includes(row.type);
  if (condition.kind === 'open') return row.clock.state === 'open';
  if (condition.kind === 'release')
    return (
      row.news &&
      releaseWithin(row.news.next, condition.hours, now) === condition.due
    );
  const { metrics, advice } = row;
  if (!metrics) return null;
  switch (condition.kind) {
    case 'change': {
      const change = metrics.changes[condition.period];
      if (change === null) return null;
      const moved = condition.side === 'up' ? change : -change;
      return moved > 0 && moved * PERCENT >= condition.percent;
    }
    case 'average': {
      const average = metrics.averages[`${condition.days}`];
      return (
        average &&
        (condition.side === 'above'
          ? average.distance > 0
          : average.distance < 0)
      );
    }
    case 'volatility':
      return (
        metrics.volatility &&
        (condition.level === 'calm'
          ? metrics.volatility.rank * PERCENT <= limits.calmPercent
          : metrics.volatility.rank * PERCENT >= limits.livelyPercent)
      );
    case 'extreme': {
      const range = metrics.ranges[condition.period];
      return (
        range &&
        (condition.edge === 'high' ? 1 - range.place : range.place) * PERCENT <=
          limits.nearPercent
      );
    }
    case 'breakout':
      return metrics.breakout === condition.side;
    case 'trend': {
      const frame = advice?.frames.find(
        (item) => item.resolution === condition.resolution,
      );
      return frame && frame.lean === condition.side;
    }
    case 'agreement':
      return (
        advice &&
        advice.frames.length > 0 &&
        advice.frames.every((frame) => frame.lean === condition.side)
      );
    case 'advice':
      return (
        advice &&
        advice.verdict === condition.side &&
        (!condition.proven || advice.proven)
      );
    case 'economy':
      return advice?.economy && advice.economy.lean === condition.side;
    case 'stretched':
      return (
        metrics.speed !== null &&
        (condition.side === 'up'
          ? metrics.speed >= FAST
          : metrics.speed <= SLOW)
      );
    case 'streak':
      return condition.side === 'up'
        ? metrics.streak >= condition.days
        : metrics.streak <= -condition.days;
    case 'level': {
      const level =
        condition.edge === 'floor' ? advice?.support : advice?.resistance;
      return (
        level &&
        (Math.abs(level.price - metrics.price) / metrics.price) * PERCENT <=
          condition.percent
      );
    }
  }
};

export const matchScan = (
  row: MarketRow,
  query: ScanQuery,
  limits: Limits,
  now: number,
): ScanAnswer => {
  const answers = query.conditions.map((condition) =>
    answer(holds(row, condition, limits, now)),
  );
  if (answers.length === 0) return 'yes';
  const decisive = query.match === 'all' ? 'no' : 'yes';
  if (answers.includes(decisive)) return decisive;
  if (answers.includes('unknown')) return 'unknown';
  return query.match === 'all' ? 'yes' : 'no';
};
