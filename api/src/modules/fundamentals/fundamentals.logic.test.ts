import { describe, expect, it } from 'vitest';

import { fundamentalsAddress, isDataset, isSymbol } from './fundamentals.logic';

const template = 'https://data.example.com/{dataset}?symbol={symbol}';

describe('fundamentals addresses', () => {
  it('fills the template with the dataset and the symbol', () => {
    expect(fundamentalsAddress(template, 'earnings', 'AAPL')).toBe(
      'https://data.example.com/earnings?symbol=AAPL',
    );
  });

  it('encodes symbols that contain separators', () => {
    expect(fundamentalsAddress(template, 'dividends', 'EUR/USD')).toBe(
      'https://data.example.com/dividends?symbol=EUR%2FUSD',
    );
  });

  it('refuses an empty template, a bad name and a plain http address', () => {
    expect(fundamentalsAddress('', 'earnings', 'AAPL')).toBeUndefined();
    expect(fundamentalsAddress(template, '../x', 'AAPL')).toBeUndefined();
    expect(fundamentalsAddress(template, 'earnings', 'A B')).toBeUndefined();
    expect(
      fundamentalsAddress('http://x.com/{dataset}/{symbol}', 'earnings', 'A'),
    ).toBeUndefined();
  });

  it('checks dataset and symbol names', () => {
    expect(isDataset('financial_fq')).toBe(true);
    expect(isDataset('Financial')).toBe(false);
    expect(isSymbol('BTC-USD')).toBe(true);
    expect(isSymbol('a;b')).toBe(false);
  });
});
