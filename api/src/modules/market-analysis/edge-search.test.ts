import { describe, expect, it } from 'vitest';

import {
  economyScore,
  joinScores,
  STYLES,
  styleScore,
  type EconomyGroup,
  type Style,
} from './edge-rule';
import { families, searchEdge, type EdgeData } from './edge-search';

const RULES = {
  unseenPercent: 30,
  minCases: 100,
  minUnseenCases: 40,
  minTStat: 2,
  periods: 5,
  minGoodPeriods: 4,
};
const COUNT = 30_000;

const random = (seed: number) => {
  let state = seed;
  return (): number => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647 - 0.5;
  };
};

const marketOf = (
  seed: number,
  pull: (index: number, economy: number) => number,
): EdgeData => {
  const next = random(seed);
  const economy = new Float64Array(COUNT);
  let mood = 0;
  for (let index = 0; index < COUNT; index += 1) {
    if (index % 96 === 0) mood = next() * 2;
    economy[index] = mood;
  }
  const closes = new Float64Array(COUNT);
  let price = 1000;
  for (let index = 0; index < COUNT; index += 1) {
    closes[index] = price;
    price += next() + pull(index, economy[index] ?? 0);
  }
  return {
    stepMs: 900_000,
    times: Float64Array.from({ length: COUNT }, (_, index) => index * 900_000),
    closes,
    spreads: new Float64Array(COUNT).fill(0.02),
    ranges: new Float64Array(COUNT).fill(1),
    styles: new Map<Style, Float64Array>(
      STYLES.map((style) => [
        style,
        Float64Array.from({ length: COUNT }, () => next() * 2),
      ]),
    ),
    economy: new Map<EconomyGroup, Float64Array>([['news', economy]]),
  };
};

describe('edge search', () => {
  it('finds nothing to adopt in random markets', async () => {
    const statuses = await Promise.all(
      Array.from({ length: 12 }, (_, seed) =>
        searchEdge(
          marketOf(seed + 11, () => 0),
          RULES,
        ),
      ),
    );
    expect(statuses.filter((item) => item.status === 'found')).toEqual([]);
  }, 40_000);

  it('finds an economic effect that is really there', async () => {
    const result = await searchEdge(
      marketOf(5, (_, economy) => economy * 0.08),
      RULES,
    );
    expect(result.status).toBe('found');
    expect(result.best?.rule.economy).toBe('news');
    expect(result.best?.unseen?.averageMove).toBeGreaterThan(0);
  });

  it('drops an effect that vanished after the search period', async () => {
    const result = await searchEdge(
      marketOf(5, (index, economy) =>
        index < COUNT * 0.7 ? economy * 0.08 : -economy * 0.08,
      ),
      RULES,
    );
    expect(result.status).toBe('failed_unseen');
  });

  it('asks more of the winner when it tries more rules', async () => {
    const result = await searchEdge(
      marketOf(3, () => 0),
      RULES,
    );
    expect(result.trials).toBe(families(true).length * 6);
    expect(result.requiredTStat).toBeGreaterThan(3);
    expect(families(false)).toHaveLength(STYLES.length);
  });
});

describe('edge rules', () => {
  const frame = (trend: number, momentum: number) => ({
    trend,
    momentum,
    structure: 0,
    stretch: 0,
    score: trend,
  });

  it('buys a dip only inside a longer rise', () => {
    const dip = [frame(0, -0.6), frame(0, -0.6), frame(0.8, 0), frame(0.8, 0)];
    const rally = [frame(0, 0.6), frame(0, 0.6), frame(0.8, 0), frame(0.8, 0)];
    expect(styleScore('pullback', dip)).toBeGreaterThan(0.4);
    expect(styleScore('pullback', rally)).toBe(0);
  });

  it('keeps the technical view only when the economy agrees', () => {
    const rule = {
      style: 'trend',
      economy: 'news',
      economyFloor: 0.2,
    } as const;
    expect(joinScores(rule, 0.5, 0.3)).toBe(0.5);
    expect(joinScores(rule, 0.5, -0.3)).toBe(0);
    expect(joinScores(rule, 0.5, 0.1)).toBe(0);
    expect(joinScores({ ...rule, style: null }, 0, -0.3)).toBe(-0.3);
  });

  it('adds up the factors of a group', () => {
    expect(economyScore('rates', { rates: 0.3, expectations: 0.2 })).toBe(0.5);
    expect(economyScore('banks', { rates: 1 })).toBe(0);
  });
});
