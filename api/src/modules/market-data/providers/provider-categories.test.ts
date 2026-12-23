import { describe, expect, it } from 'vitest';

import { capitalDescriptor } from './capital/capital.provider';
import { oandaDescriptor } from './oanda/oanda.provider';
import { categoryOf } from './provider-descriptor';

describe('categoryOf', () => {
  it('maps each provider type to the shared category', () => {
    expect(categoryOf(capitalDescriptor, 'CRYPTOCURRENCIES')).toBe('crypto');
    expect(categoryOf(capitalDescriptor, 'CURRENCIES')).toBe('forex');
    expect(categoryOf(oandaDescriptor, 'CURRENCY')).toBe('forex');
    expect(categoryOf(oandaDescriptor, 'METAL')).toBe('commodities');
  });

  it('leaves unknown types and providers without a category', () => {
    expect(categoryOf(capitalDescriptor, 'SOMETHING')).toBeUndefined();
    expect(categoryOf(undefined, 'CURRENCIES')).toBeUndefined();
  });
});
