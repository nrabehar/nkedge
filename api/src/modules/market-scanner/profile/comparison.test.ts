import { describe, expect, it } from 'vitest';

import { currencyPairOf, currencyStrength } from './currency-strength';
import { linksOf } from './market-links';

describe('currencyStrength', () => {
  const pairs = [
    { base: 'EUR', quote: 'USD', change: 0.01 },
    { base: 'GBP', quote: 'USD', change: 0.001 },
    { base: 'USD', quote: 'JPY', change: 0.02 },
  ];

  it('ranks currencies and centres them on zero', () => {
    const result = currencyStrength(pairs, 4);
    expect(result.map((item) => item.currency)).toEqual([
      'EUR',
      'GBP',
      'USD',
      'JPY',
    ]);
    const [eur, , usd] = result;
    expect((eur?.value ?? 0) - (usd?.value ?? 0)).toBeCloseTo(0.01, 3);
  });

  it('stays silent without enough currencies', () => {
    expect(currencyStrength(pairs, 5)).toEqual([]);
  });

  it('reads pairs from currency markets only', () => {
    expect(currencyPairOf('EURUSD', 'CURRENCIES')).toEqual({
      base: 'EUR',
      quote: 'USD',
    });
    expect(currencyPairOf('BTCUSD', 'CRYPTOCURRENCIES')).toBeNull();
    expect(currencyPairOf('GOLD', 'COMMODITIES')).toBeNull();
  });
});

describe('linksOf', () => {
  const closes = (move: (day: number) => number) => {
    let price = 100;
    return new Map(
      Array.from({ length: 40 }, (_, day) => {
        price *= 1 + move(day);
        return [day, price] as const;
      }),
    );
  };
  const wave = (day: number) => Math.sin(day) / 100;

  it('measures markets that move together or apart', () => {
    const { pairs } = linksOf([
      { id: 'a', closes: closes(wave) },
      { id: 'b', closes: closes(wave) },
      { id: 'c', closes: closes((day) => -wave(day)) },
    ]);
    expect(pairs.map((pair) => pair.value)).toEqual([1, -1, -1]);
    expect(pairs[0]?.days).toBe(39);
  });

  it('skips a pair with too few common days', () => {
    const short = new Map([...closes(wave)].slice(0, 10));
    expect(
      linksOf([
        { id: 'a', closes: closes(wave) },
        { id: 'b', closes: short },
      ]).pairs,
    ).toEqual([]);
  });
});
