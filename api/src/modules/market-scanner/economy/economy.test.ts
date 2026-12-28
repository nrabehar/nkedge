import { describe, expect, it } from 'vitest';

import { DAY_MS, type PriceBar } from '../snapshot/price-bar';
import {
  releaseGroups,
  withoutDoubles,
  type EventRow,
} from './calendar-entries';
import { ReactionMeter, surpriseOf } from './reaction-math';
import { releaseKey, titleKey } from './release-title';

const STEP = 900_000;
const START = Date.UTC(2026, 0, 5);

const event = (patch: Partial<EventRow>): EventRow => ({
  id: 'a',
  sourceId: 'main',
  title: 'Non Farm Payrolls',
  subject: 'USD',
  importance: 3,
  scheduledAt: new Date(START),
  period: null,
  unit: null,
  actual: null,
  firstActual: null,
  forecast: null,
  consensus: null,
  previous: null,
  ...patch,
});

describe('release titles', () => {
  it('recognises the same release under two names', () => {
    expect(titleKey('Nonfarm Payrolls')).toBe(titleKey('Non Farm Payrolls'));
    expect(titleKey('CPI y/y')).toBe(titleKey('Inflation Rate YoY Flash'));
  });

  it('keeps first and final figures apart when measuring', () => {
    expect(releaseKey('USD', 'GDP QoQ Adv')).not.toBe(
      releaseKey('USD', 'GDP QoQ Final'),
    );
  });
});

describe('withoutDoubles', () => {
  it('prefers the richest source', () => {
    const rows = [
      event({ id: 'b', sourceId: 'other', title: 'Nonfarm Payrolls' }),
      event({ id: 'a' }),
      event({
        id: 'c',
        sourceId: 'other',
        title: 'Nonfarm Payrolls',
        scheduledAt: new Date(START + 2 * DAY_MS),
      }),
      event({
        id: 'd',
        sourceId: 'other',
        title: 'Retail Sales MoM',
        scheduledAt: new Date(START + DAY_MS),
      }),
    ];
    expect(
      withoutDoubles(rows, ['main', 'other']).map((row) => row.id),
    ).toEqual(['a', 'd']);
  });
});

describe('releaseGroups', () => {
  it('leads with the most important release of the minute', () => {
    const [group] = releaseGroups([
      event({ id: 'low', importance: 1, title: 'Small' }),
      event({ id: 'high', firstActual: 5, actual: 6, consensus: 4 }),
    ]);
    expect(group?.lead.id).toBe('high');
    expect(group?.lead.actual).toBe(5);
    expect(group?.lead.surprise).toBe('above');
    expect(group?.others).toHaveLength(1);
  });
});

describe('ReactionMeter', () => {
  const releaseIndex = 54;
  const bars: PriceBar[] = Array.from({ length: 96 * 10 }, (_, index) => {
    const day = Math.floor(index / 96);
    const hot = index % 96 === releaseIndex && day % 2 === 0;
    return {
      time: START + index * STEP,
      open: 100,
      high: hot ? 102 : 100.1,
      low: 100,
      close: hot ? 101 : 100,
    };
  });
  const meter = new ReactionMeter(bars, STEP, 15);
  const releases = [0, 2, 4, 6].map((day) => ({
    at: START + (day * 96 + releaseIndex) * STEP,
    actual: day === 6 ? 1 : 3,
    expected: 2,
  }));

  it('compares the move after a release with the same time on other days', () => {
    const stats = meter.stats(releases);
    expect(stats?.cases).toBe(4);
    expect(stats?.range).toBeCloseTo(0.02, 5);
    expect(stats?.usual).toBeCloseTo(0.0105, 4);
    expect(stats?.above).toEqual({ cases: 3, rose: 3 });
    expect(stats?.below).toEqual({ cases: 1, rose: 1 });
  });

  it('says nothing when prices are missing', () => {
    expect(meter.stats(releases.slice(0, 2))).toBeNull();
    expect(
      meter.moveAfter({ at: START - DAY_MS, actual: 1, expected: 1 }),
    ).toBeNull();
  });
});

describe('surpriseOf', () => {
  it('needs both figures', () => {
    expect(surpriseOf(1, null)).toBeNull();
    expect(surpriseOf(1, 1)).toBe('equal');
    expect(surpriseOf(1, 2)).toBe('below');
  });
});
