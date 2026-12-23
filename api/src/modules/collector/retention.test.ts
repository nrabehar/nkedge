import { describe, expect, it } from 'vitest';

import { collectionWindow, measurementDue } from './retention';

describe('collectionWindow', () => {
  it('collects all history when nothing is retained yet', () => {
    expect(
      collectionWindow({ since: new Date(0), retainedFrom: null }),
    ).toEqual({ since: new Date(0), allHistory: true });
  });

  it('starts at the retention cutoff once the bar limit is reached', () => {
    const cutoff = new Date('2026-06-01T00:00:00Z');
    expect(
      collectionWindow({ since: new Date(0), retainedFrom: cutoff }),
    ).toEqual({ since: cutoff, allHistory: false });
  });

  it('keeps a later requested start over an older cutoff', () => {
    const since = new Date('2026-09-01T00:00:00Z');
    expect(
      collectionWindow({
        since,
        retainedFrom: new Date('2026-06-01T00:00:00Z'),
      }),
    ).toEqual({ since, allHistory: false });
  });
});

describe('measurementDue', () => {
  it('measures a series never measured or measured too long ago', () => {
    expect(measurementDue(null, 1000, 600)).toBe(true);
    expect(measurementDue(new Date(100), 1000, 600)).toBe(true);
    expect(measurementDue(new Date(500), 1000, 600)).toBe(false);
  });
});
