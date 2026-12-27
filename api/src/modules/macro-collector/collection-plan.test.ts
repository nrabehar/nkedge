import { describe, expect, it } from 'vitest';

import {
  byUrgency,
  backfillPlan,
  burstWindow,
  chunkWindows,
  historyStart,
  inBurst,
  liveWindow,
  retryDelayMs,
  seriesSince,
} from './collection-plan';

const at = (text: string): Date => new Date(text);
const NOW = at('2026-12-15T13:29:50Z');
const SETTINGS = {
  lookbackDays: 3,
  lookaheadDays: 14,
  backfillChunksPerRun: 2,
  burstImportance: 3,
  burstBeforeSeconds: 30,
  burstAfterSeconds: 900,
};

describe('collection windows', () => {
  it('splits a range into windows no longer than the source allows', () => {
    expect(
      chunkWindows(at('2026-12-01T00:00:00Z'), at('2026-12-04T12:00:00Z'), 2),
    ).toEqual([
      { from: at('2026-12-01T00:00:00Z'), to: at('2026-12-03T00:00:00Z') },
      { from: at('2026-12-03T00:00:00Z'), to: at('2026-12-04T12:00:00Z') },
    ]);
  });

  it('covers recent days and the coming weeks', () => {
    expect(liveWindow(NOW, SETTINGS)).toEqual({
      from: at('2026-12-12T13:29:50Z'),
      to: at('2026-12-29T13:29:50Z'),
    });
  });

  it('starts history at the day the source starts', () => {
    expect(historyStart('2019-01-01')).toEqual(at('2019-01-01T00:00:00Z'));
  });

  it('walks history backwards a few chunks per run until the start', () => {
    const start = at('2026-12-01T00:00:00Z');
    const first = backfillPlan(null, start, NOW, 4, SETTINGS);
    expect(first.windows).toEqual([
      { from: at('2026-12-08T13:29:50Z'), to: at('2026-12-12T13:29:50Z') },
      { from: at('2026-12-04T13:29:50Z'), to: at('2026-12-08T13:29:50Z') },
    ]);
    const second = backfillPlan(first.reached, start, NOW, 4, SETTINGS);
    expect(first.complete).toBe(false);
    expect(second.windows).toEqual([
      { from: start, to: at('2026-12-04T13:29:50Z') },
    ]);
    expect(second.complete).toBe(true);
    expect(backfillPlan(start, start, NOW, 4, SETTINGS).windows).toEqual([]);
  });
});

describe('retries', () => {
  it('doubles the wait per failure up to the cap and honours retry-after', () => {
    expect(retryDelayMs(1, 60, undefined)).toBe(30_000);
    expect(retryDelayMs(3, 60, undefined)).toBe(120_000);
    expect(retryDelayMs(20, 60, undefined)).toBe(3_600_000);
    expect(retryDelayMs(1, 60, 300_000)).toBe(300_000);
  });
});

const release = (importance: number, actual: number | null) => ({
  scheduledAt: at('2026-12-15T13:30:00Z'),
  importance,
  actual,
});

describe('release bursts', () => {
  it('polls fast around an important release until its actual is in', () => {
    expect(inBurst([release(3, null)], NOW, SETTINGS)).toBe(true);
    expect(inBurst([release(3, 0.4)], NOW, SETTINGS)).toBe(false);
    expect(inBurst([release(2, null)], NOW, SETTINGS)).toBe(false);
    expect(
      inBurst([release(3, null)], at('2026-12-15T13:46:00Z'), SETTINGS),
    ).toBe(false);
    expect(
      inBurst([release(3, null)], at('2026-12-15T13:29:00Z'), SETTINGS),
    ).toBe(false);
  });

  it('asks only for the minutes around now during a burst', () => {
    expect(burstWindow(NOW, SETTINGS)).toEqual({
      from: at('2026-12-15T13:14:50Z'),
      to: at('2026-12-15T13:31:20Z'),
    });
  });
});

describe('series resume point', () => {
  it('re-reads a few days before the last stored period', () => {
    expect(seriesSince(at('2026-12-20T00:00:00Z'), 10)).toEqual(
      at('2026-12-10T00:00:00Z'),
    );
    expect(seriesSince(undefined, 10)).toBeUndefined();
  });
});

const dueOn = (iso: string) => ({ state: { nextRunAt: new Date(iso) } });

describe('byUrgency', () => {
  it('runs requested and never-run sources before scheduled ones', () => {
    const requested = { state: { nextRunAt: null } };
    const fresh = { state: null };
    const later = dueOn('2026-12-27T10:00:00Z');
    const sooner = dueOn('2026-12-27T09:00:00Z');
    expect(byUrgency([later, requested, sooner, fresh])).toEqual([
      requested,
      fresh,
      sooner,
      later,
    ]);
  });
});
