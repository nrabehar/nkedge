import { correlationOf, rounded } from '../statistics';
import type { MarketLinkSet } from './profile.types';

const MIN_COMMON_DAYS = 20;

export interface DailyCloses {
  id: string;
  closes: ReadonlyMap<number, number>;
}

const commonReturns = (
  a: ReadonlyMap<number, number>,
  b: ReadonlyMap<number, number>,
): { a: number[]; b: number[] } => {
  const days = [...a.keys()]
    .filter((day) => b.has(day))
    .toSorted((x, y) => x - y);
  const returns = { a: [] as number[], b: [] as number[] };
  for (let index = 1; index < days.length; index += 1) {
    const [before, day] = [days[index - 1], days[index]];
    const [a0, a1] = [a.get(before), a.get(day)];
    const [b0, b1] = [b.get(before), b.get(day)];
    if (!a0 || !a1 || !b0 || !b1) continue;
    returns.a.push(Math.log(a1 / a0));
    returns.b.push(Math.log(b1 / b0));
  }
  return returns;
};

export const linksOf = (markets: readonly DailyCloses[]): MarketLinkSet => {
  const pairs: MarketLinkSet['pairs'] = [];
  for (const [index, left] of markets.entries()) {
    for (const right of markets.slice(index + 1)) {
      const returns = commonReturns(left.closes, right.closes);
      if (returns.a.length < MIN_COMMON_DAYS) continue;
      const value = correlationOf(returns.a, returns.b);
      if (value !== null)
        pairs.push({
          a: left.id,
          b: right.id,
          value: rounded(value, 2),
          days: returns.a.length,
        });
    }
  }
  return { markets: markets.map((market) => market.id), pairs };
};
