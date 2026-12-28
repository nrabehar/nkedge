import { describe, expect, it } from 'vitest';

import { matchSymbol } from './symbol-match';

const known = ['EURUSD', 'GOLD', 'US100', 'US500', 'BTCUSD'];

describe('broker symbols', () => {
  it('ignores the suffixes brokers add', () => {
    expect(matchSymbol('EURUSD.pro', known)).toBe('EURUSD');
    expect(matchSymbol('eurusdm', known)).toBe('EURUSD');
    expect(matchSymbol('BTC/USD', known)).toBe('BTCUSD');
  });

  it('knows the other names of a market', () => {
    expect(matchSymbol('XAUUSD', known)).toBe('GOLD');
    expect(matchSymbol('XAUUSD.r', known)).toBe('GOLD');
    expect(matchSymbol('USTEC', known)).toBe('US100');
  });

  it('leaves an unknown market alone', () => {
    expect(matchSymbol('AAPL', known)).toBeUndefined();
    expect(matchSymbol('', known)).toBeUndefined();
  });
});
