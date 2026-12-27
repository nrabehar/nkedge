import type { Bar } from './indicators';

const SIDE = 3;

export interface Swing {
  index: number;
  kind: 'high' | 'low';
  price: number;
}

const isPeak = (
  bars: readonly Bar[],
  at: number,
  beats: (a: Bar, b: Bar) => boolean,
): boolean => {
  const middle = bars[at];
  if (!middle) return false;
  for (let step = 1; step <= SIDE; step += 1) {
    const left = bars[at - step];
    const right = bars[at + step];
    if (!left || !right || !beats(middle, left) || !beats(middle, right))
      return false;
  }
  return true;
};

export const confirmedAt = (bars: readonly Bar[], index: number): Swing[] => {
  const at = index - SIDE;
  const bar = bars[at];
  if (!bar) return [];
  const swings: Swing[] = [];
  if (isPeak(bars, at, (a, b) => a.high > b.high))
    swings.push({ index: at, kind: 'high', price: bar.high });
  if (isPeak(bars, at, (a, b) => a.low < b.low))
    swings.push({ index: at, kind: 'low', price: bar.low });
  return swings;
};

export interface Level {
  price: number;
  touches: number;
}

export const levelsOf = (bars: readonly Bar[], tolerance: number): Level[] => {
  const prices = bars
    .flatMap((_, index) => confirmedAt(bars, index))
    .map((swing) => swing.price)
    .toSorted((a, b) => a - b);
  const levels: Level[] = [];
  for (const price of prices) {
    const last = levels.at(-1);
    if (last && price - last.price <= tolerance) {
      last.price = (last.price * last.touches + price) / (last.touches + 1);
      last.touches += 1;
    } else levels.push({ price, touches: 1 });
  }
  return levels;
};

export const nearestLevels = (
  levels: readonly Level[],
  price: number,
): { support: Level | null; resistance: Level | null } => {
  const pick = (side: readonly Level[]): Level | null => {
    const near = side.toSorted(
      (a, b) => Math.abs(a.price - price) - Math.abs(b.price - price),
    );
    return near.find((level) => level.touches >= 2) ?? near[0] ?? null;
  };
  return {
    support: pick(levels.filter((level) => level.price < price)),
    resistance: pick(levels.filter((level) => level.price > price)),
  };
};
