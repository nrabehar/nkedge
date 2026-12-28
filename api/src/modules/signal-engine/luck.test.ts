import { describe, expect, it } from 'vitest';

import { certaintyOf, requiredCertainty } from './luck';

describe('requiredCertainty', () => {
  it('matches the known normal quantiles', () => {
    expect(requiredCertainty(1, 0.05)).toBeCloseTo(1.645, 3);
    expect(requiredCertainty(1, 0.01)).toBeCloseTo(2.326, 3);
    expect(requiredCertainty(1000, 1)).toBeCloseTo(3.09, 2);
  });

  it('asks for more proof when more markets are tested', () => {
    expect(requiredCertainty(384, 0.1)).toBeGreaterThan(
      requiredCertainty(10, 0.1),
    );
  });

  it('asks for nothing when luck is accepted', () => {
    expect(requiredCertainty(10, 1000)).toBe(0);
  });
});

describe('certaintyOf', () => {
  it('is the average result over its uncertainty', () => {
    expect(certaintyOf([1, 2, 3])).toBeCloseTo(3.464, 3);
    expect(certaintyOf([-1, -2, -3])).toBeCloseTo(-3.464, 3);
  });

  it('claims nothing without enough to measure', () => {
    expect(certaintyOf([])).toBe(0);
    expect(certaintyOf([5])).toBe(0);
    expect(certaintyOf([1, 1, 1])).toBe(0);
  });
});
