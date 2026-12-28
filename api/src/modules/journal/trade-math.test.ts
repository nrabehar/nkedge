import { describe, expect, it } from 'vitest';

import {
  impliedRisk,
  levelsProblem,
  profit,
  riskMoney,
  totalsOf,
  type ExitFacts,
} from './trade-math';

const long = {
  side: 'long',
  size: 2,
  contractSize: 100,
  entryPrice: 2000,
} as const;

const exit = (patch: Partial<ExitFacts>): ExitFacts => ({
  at: new Date('2026-01-02T00:00:00Z'),
  size: 1,
  price: 2010,
  reason: 'manual',
  estimated: false,
  result: 1000,
  ...patch,
});

describe('profit and risk', () => {
  it('converts the move into the account currency', () => {
    expect(profit(long, 1, 2010, 0.5)).toBe(500);
    expect(profit({ ...long, side: 'short' }, 1, 2010, 1)).toBe(-1000);
  });

  it('never guesses a result without a rate', () => {
    expect(profit(long, 1, 2010, null)).toBeNull();
    expect(riskMoney(long, 1990, null)).toBeNull();
  });

  it('counts no risk once the stop locks a profit', () => {
    expect(riskMoney(long, 1990, 1)).toBe(2000);
    expect(riskMoney(long, 2005, 1)).toBeNull();
  });

  it('refuses a target on the wrong side of the stop', () => {
    expect(levelsProblem('long', 1990, 1980)).toBe('stop_beyond_target');
    expect(levelsProblem('short', 1990, 1980)).toBeUndefined();
    expect(levelsProblem('long', null, 1980)).toBeUndefined();
  });
});

describe('totals of a trade', () => {
  it('stays open until everything is closed', () => {
    const totals = totalsOf(2, [exit({})], 10);
    expect(totals).toMatchObject({
      status: 'open',
      remaining: 1,
      result: 990,
      exitAt: null,
    });
  });

  it('averages the prices of partial closes', () => {
    const totals = totalsOf(
      2,
      [
        exit({
          at: new Date('2026-01-03T00:00:00Z'),
          price: 2030,
          result: 3000,
          reason: 'target',
          estimated: true,
        }),
        exit({}),
      ],
      0,
    );
    expect(totals).toMatchObject({
      status: 'closed',
      remaining: 0,
      exitPrice: 2020,
      exitReason: 'target',
      estimated: true,
      result: 4000,
    });
  });

  it('keeps the result unknown when one part has no rate', () => {
    expect(totalsOf(1, [exit({ result: null })], 0).result).toBeNull();
  });
});

describe('risk read from a broker result', () => {
  const terms = { ...long, contractSize: 1 };
  const [entry, size] = [terms.entryPrice, terms.size];

  it('uses the money the broker really gave for the move', () => {
    const exits = [{ price: entry + 20, size, result: 400 }];
    expect(impliedRisk(terms, entry - 10, exits)).toBe(200);
  });

  it('stays silent when the move is too small or contradicts the result', () => {
    const near = [{ price: entry + 0.1, size, result: 3 }];
    const odd = [{ price: entry + 20, size, result: -400 }];
    expect(impliedRisk(terms, entry - 10, near)).toBeNull();
    expect(impliedRisk(terms, entry - 10, odd)).toBeNull();
  });
});
