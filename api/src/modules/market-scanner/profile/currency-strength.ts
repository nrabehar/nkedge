import { rounded } from '../statistics';

export interface PairChange {
  base: string;
  quote: string;
  change: number;
}

export interface CurrencyStrength {
  currency: string;
  value: number;
  pairs: number;
}

const ROUNDS = 400;
const DAMPING = 0.5;
const CODE = /^[A-Z]{3}$/;

export const currencyPairOf = (
  symbol: string,
  type: string,
): { base: string; quote: string } | null => {
  const clean = symbol.toUpperCase().replaceAll(/[^A-Z]/g, '');
  if (!/^(curr|forex|fx)/i.test(type) || clean.length !== 6) return null;
  const base = clean.slice(0, 3);
  const quote = clean.slice(3);
  return CODE.test(base) && CODE.test(quote) && base !== quote
    ? { base, quote }
    : null;
};

const largestGroup = (pairs: readonly PairChange[]): Set<string> => {
  const neighbours = new Map<string, string[]>();
  for (const { base, quote } of pairs) {
    neighbours.set(base, [...(neighbours.get(base) ?? []), quote]);
    neighbours.set(quote, [...(neighbours.get(quote) ?? []), base]);
  }
  let largest = new Set<string>();
  const seen = new Set<string>();
  for (const start of neighbours.keys()) {
    if (seen.has(start)) continue;
    const group = new Set([start]);
    for (const code of group)
      for (const next of neighbours.get(code) ?? []) group.add(next);
    for (const code of group) seen.add(code);
    if (group.size > largest.size) largest = group;
  }
  return largest;
};

export const currencyStrength = (
  pairs: readonly PairChange[],
  minCurrencies: number,
): CurrencyStrength[] => {
  const group = largestGroup(pairs);
  if (group.size < minCurrencies) return [];
  const used = pairs
    .filter((pair) => group.has(pair.base))
    .map((pair) => ({ ...pair, move: Math.log1p(pair.change) }));
  const counts = new Map<string, number>();
  for (const { base, quote } of used) {
    counts.set(base, (counts.get(base) ?? 0) + 1);
    counts.set(quote, (counts.get(quote) ?? 0) + 1);
  }
  let levels = new Map([...group].map((code) => [code, 0]));
  for (let round = 0; round < ROUNDS; round += 1) {
    const sums = new Map<string, number>();
    for (const { base, quote, move } of used) {
      sums.set(base, (sums.get(base) ?? 0) + (levels.get(quote) ?? 0) + move);
      sums.set(quote, (sums.get(quote) ?? 0) + (levels.get(base) ?? 0) - move);
    }
    levels = new Map(
      [...levels].map(([code, level]) => [
        code,
        level +
          DAMPING * ((sums.get(code) ?? 0) / (counts.get(code) ?? 1) - level),
      ]),
    );
  }
  const mean =
    [...levels.values()].reduce((sum, level) => sum + level, 0) / levels.size;
  return [...levels]
    .map(([currency, level]) => ({
      currency,
      value: rounded(Math.expm1(level - mean)),
      pairs: counts.get(currency) ?? 0,
    }))
    .toSorted((a, b) => b.value - a.value);
};
