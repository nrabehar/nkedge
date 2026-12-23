import { describe, expect, it } from 'vitest';

import {
  allocateBars,
  collectionWindow,
  extendedStart,
  measurementDue,
} from './retention';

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

const held = (id: string, storedBars: number, trimmed = false) => ({
  id,
  storedBars,
  trimmed,
});

describe('allocateBars', () => {
  it('leaves every series alone while the pair fits its budget', () => {
    expect(allocateBars(1000, [held('m1', 600), held('h1', 100)])).toEqual(
      new Map([
        ['m1', null],
        ['h1', null],
      ]),
    );
  });

  it('keeps small series whole and caps the largest ones evenly', () => {
    const limits = allocateBars(1000, [
      held('m1', 2000),
      held('m5', 800),
      held('d1', 100),
    ]);
    expect(limits.get('m1')).toBe(450);
    expect(limits.get('m5')).toBe(450);
    expect(limits.get('d1')).toBe(450);
  });

  it('hands spare room back to trimmed series so they can grow again', () => {
    expect(
      allocateBars(1000, [held('m1', 400, true), held('h1', 100)]),
    ).toEqual(
      new Map([
        ['m1', 900],
        ['h1', null],
      ]),
    );
  });

  it('never caps a series below one bar', () => {
    expect(allocateBars(0, [held('m1', 10)]).get('m1')).toBe(1);
  });
});

describe('extendedStart', () => {
  it('moves the start back by the room the series gained', () => {
    expect(
      extendedStart(
        {
          storedBars: 11,
          storedFrom: new Date(1000),
          storedTo: new Date(2000),
        },
        21,
      ),
    ).toEqual(new Date(0));
  });

  it('cannot estimate a start without a measured span', () => {
    expect(
      extendedStart({ storedBars: 1, storedFrom: null, storedTo: null }, 10),
    ).toBeNull();
  });
});
