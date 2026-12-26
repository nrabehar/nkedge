import { describe, expect, it } from 'vitest';

import { economyOf } from './economies';
import {
  asList,
  parseCsv,
  parseNumber,
  parseQuantity,
  parseUsDate,
} from './parse-values';

describe('parse values', () => {
  it('reads calendar quantities with units and scales', () => {
    expect(parseQuantity('0.4%')).toBe(0.4);
    expect(parseQuantity('-1.2K')).toBe(-1200);
    expect(parseQuantity('2.5M')).toBe(2_500_000);
    expect(parseQuantity('1,234.5')).toBe(1234.5);
    expect(parseQuantity('<0.1%')).toBe(0.1);
    expect(parseQuantity('')).toBeNull();
    expect(parseQuantity('n/a')).toBeNull();
    expect(parseQuantity(undefined)).toBeNull();
  });

  it('reads plain numbers and rejects blanks', () => {
    expect(parseNumber('3.75')).toBe(3.75);
    expect(parseNumber('.')).toBeNull();
    expect(parseNumber('  ')).toBeNull();
    expect(parseNumber(null)).toBeNull();
  });

  it('splits csv lines and drops quotes around cells', () => {
    expect(parseCsv('Date,"2 Yr"\r\n12/24/2026,4.85\n\n')).toEqual([
      ['Date', '2 Yr'],
      ['12/24/2026', '4.85'],
    ]);
  });

  it('reads US dates as UTC days', () => {
    expect(parseUsDate('12/24/2026')?.toISOString()).toBe(
      '2026-12-24T00:00:00.000Z',
    );
    expect(parseUsDate('garbage')).toBeUndefined();
  });

  it('wraps single values into lists', () => {
    expect(asList(undefined)).toEqual([]);
    expect(asList(1)).toEqual([1]);
    expect(asList([1, 2])).toEqual([1, 2]);
  });

  it('maps countries to currencies and keeps currency codes', () => {
    expect(economyOf('US')).toBe('USD');
    expect(economyOf('eu')).toBe('EUR');
    expect(economyOf('AUD')).toBe('AUD');
    expect(economyOf('ZZ')).toBeUndefined();
    expect(economyOf('Euro')).toBeUndefined();
  });
});
