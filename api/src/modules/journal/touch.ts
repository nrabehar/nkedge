import { direction, type TradeSide } from './trade-math';

export interface TouchCandle {
  time: Date;
  open: number;
  high: number;
  low: number;
}

export interface Touch {
  reason: 'stop' | 'target' | 'signal';
  price: number;
  at: Date;
}

export interface Levels {
  side: TradeSide;
  stop: number | null;
  target: number | null;
}

export const touchOf = (
  { side, stop, target }: Levels,
  candle: TouchCandle,
  stepMs: number,
): Touch | undefined => {
  const long = direction(side) === 1;
  const at = new Date(candle.time.getTime() + stepMs);
  const hitStop =
    stop !== null && (long ? candle.low <= stop : candle.high >= stop);
  if (hitStop) {
    return {
      reason: 'stop',
      price: long ? Math.min(stop, candle.open) : Math.max(stop, candle.open),
      at,
    };
  }
  const hitTarget =
    target !== null && (long ? candle.high >= target : candle.low <= target);
  return hitTarget ? { reason: 'target', price: target, at } : undefined;
};

export const firstOf = (
  touches: readonly (Touch | undefined)[],
): Touch | undefined =>
  touches
    .filter((touch) => touch !== undefined)
    .toSorted((a, b) => a.at.getTime() - b.at.getTime())[0];
