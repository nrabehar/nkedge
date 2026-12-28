import { median, rounded } from '../statistics';
import { DAY_MS, type PriceBar } from '../snapshot/price-bar';
import type {
  PastRelease,
  ReactionStats,
  ReleaseMove,
  Surprise,
} from './economy.types';

const MINUTE_MS = 60_000;
const MIN_KEPT = 3;

export const surpriseOf = (
  actual: number | null,
  expected: number | null,
): Surprise | null => {
  if (actual === null || expected === null) return null;
  if (actual === expected) return 'equal';
  return actual > expected ? 'above' : 'below';
};

const windowFrom = (
  bars: readonly PriceBar[],
  index: number,
  count: number,
  stepMs: number,
): { move: number; range: number } | null => {
  const first = bars[index];
  const last = bars[index + count - 1];
  if (!first || !last || last.time - first.time !== (count - 1) * stepMs)
    return null;
  let high = first.high;
  let low = first.low;
  for (let at = index; at < index + count; at += 1) {
    high = Math.max(high, bars[at].high);
    low = Math.min(low, bars[at].low);
  }
  return {
    move: (last.close - first.open) / first.open,
    range: (high - low) / first.open,
  };
};

export class ReactionMeter {
  private readonly byTime: Map<number, number>;
  private readonly usual = new Map<number, number | null>();
  private readonly count: number;

  constructor(
    private readonly bars: readonly PriceBar[],
    private readonly stepMs: number,
    minutes: number,
  ) {
    this.byTime = new Map(bars.map((bar, index) => [bar.time, index]));
    this.count = Math.max(1, Math.round((minutes * MINUTE_MS) / stepMs));
  }

  moveAfter(release: PastRelease): ReleaseMove | null {
    const time = Math.floor(release.at / this.stepMs) * this.stepMs;
    const index = this.byTime.get(time);
    const found =
      index === undefined
        ? null
        : windowFrom(this.bars, index, this.count, this.stepMs);
    return (
      found && {
        at: release.at,
        actual: release.actual,
        expected: release.expected,
        move: rounded(found.move),
        range: rounded(found.range),
      }
    );
  }

  usualAt(at: number): number | null {
    const slot = (Math.floor(at / this.stepMs) * this.stepMs) % DAY_MS;
    const known = this.usual.get(slot);
    if (known !== undefined) return known;
    const ranges: number[] = [];
    for (const [index, bar] of this.bars.entries()) {
      if (bar.time % DAY_MS !== slot) continue;
      const found = windowFrom(this.bars, index, this.count, this.stepMs);
      if (found) ranges.push(found.range);
    }
    const value = median(ranges);
    this.usual.set(slot, value);
    return value;
  }

  stats(releases: readonly PastRelease[]): ReactionStats | null {
    const moves = releases.flatMap((release) => {
      const move = this.moveAfter(release);
      return move ? [move] : [];
    });
    if (moves.length < MIN_KEPT) return null;
    const usual = median(
      moves.flatMap(({ at }) => {
        const value = this.usualAt(at);
        return value === null ? [] : [value];
      }),
    );
    const range = median(moves.map((item) => item.range));
    if (!usual || range === null) return null;
    const sideOf = (side: Surprise) => {
      const cases = moves.filter(
        ({ actual, expected }) => surpriseOf(actual, expected) === side,
      );
      return {
        cases: cases.length,
        rose: cases.filter(({ move }) => move > 0).length,
      };
    };
    return {
      cases: moves.length,
      range: rounded(range),
      usual: rounded(usual),
      ratio: rounded(range / usual, 2),
      above: sideOf('above'),
      below: sideOf('below'),
    };
  }
}
