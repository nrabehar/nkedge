import { describe, expect, it } from 'vitest';

import { ratePath, symbolCurrency } from './currencies';

const known = new Set(['EURUSD', 'USDJPY', 'GBPUSD']);

describe('currency of a market', () => {
  it('reads the last currency of a pair', () => {
    expect(symbolCurrency('EUR/USD')).toBe('USD');
    expect(symbolCurrency('BTCUSD')).toBe('USD');
    expect(symbolCurrency('US500')).toBeUndefined();
    expect(symbolCurrency('SILVER')).toBeUndefined();
  });
});

describe('conversion path', () => {
  it('finds direct, inverse and crossed pairs', () => {
    expect(ratePath('USD', 'USD', known)).toEqual([]);
    expect(ratePath('EUR', 'USD', known)).toEqual([
      { symbol: 'EURUSD', inverse: false },
    ]);
    expect(ratePath('JPY', 'EUR', known)).toEqual([
      { symbol: 'USDJPY', inverse: true },
      { symbol: 'EURUSD', inverse: true },
    ]);
  });

  it('says when no pair is collected', () => {
    expect(ratePath('CHF', 'EUR', known)).toBeUndefined();
  });
});
