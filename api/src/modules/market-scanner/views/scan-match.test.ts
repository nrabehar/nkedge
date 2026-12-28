import { describe, expect, it } from 'vitest';

import type { MarketRow } from '../scanner.types';
import { DEFAULT_SCANNER_SETTINGS } from '../settings/scanner-settings';
import { scanQuerySchema, viewQuerySchema, type Condition } from './conditions';
import { READY_VIEWS } from './ready-views';
import { matchScan } from './scan-match';

const NOW = Date.UTC(2026, 5, 10);

const row: MarketRow = {
  id: 'gold',
  symbol: 'GOLD',
  name: 'Gold',
  type: 'COMMODITIES',
  clock: { state: 'open', opensAt: null },
  movement: 'calm',
  metrics: {
    price: 100,
    asOf: NOW,
    changes: {
      hour: 0,
      day: 0.02,
      week: -0.01,
      month: 0,
      quarter: 0,
      year: null,
    },
    sparks: { hour: [], day: [], week: [], month: [], quarter: [], year: [] },
    ranges: {
      day: null,
      week: { high: 101, low: 90, place: 0.95 },
      month: { high: 110, low: 90, place: 0.5 },
      year: null,
    },
    averages: { '20': null, '50': { value: 95, distance: 0.05 }, '200': null },
    volatility: { hourly: 1, usual: 2, ratio: 0.5, rank: 0.05, days: 60 },
    speed: 75,
    streak: 3,
    breakout: null,
  },
  advice: {
    verdict: 'up',
    strong: false,
    proven: false,
    reason: null,
    score: 0.4,
    support: { price: 99.5, touches: 2 },
    resistance: null,
    frames: [
      { resolution: 'H1', lean: 'up' },
      { resolution: 'D1', lean: 'flat' },
    ],
    economy: null,
  },
  news: {
    next: {
      id: 'x',
      title: 'Jobs',
      subject: 'USD',
      importance: 3,
      scheduledAt: new Date(NOW + 5 * 3_600_000).toISOString(),
    },
  },
};

const ask = (...conditions: Condition[]) =>
  matchScan(row, { match: 'all', conditions }, DEFAULT_SCANNER_SETTINGS, NOW);

describe('matchScan', () => {
  it.each<[Condition, string]>([
    [{ kind: 'change', period: 'day', side: 'up', percent: 1 }, 'yes'],
    [{ kind: 'change', period: 'week', side: 'up', percent: 0 }, 'no'],
    [{ kind: 'change', period: 'year', side: 'up', percent: 0 }, 'unknown'],
    [{ kind: 'average', days: 50, side: 'above' }, 'yes'],
    [{ kind: 'average', days: 200, side: 'above' }, 'unknown'],
    [{ kind: 'volatility', level: 'calm' }, 'yes'],
    [{ kind: 'extreme', period: 'week', edge: 'high' }, 'yes'],
    [{ kind: 'extreme', period: 'month', edge: 'high' }, 'no'],
    [{ kind: 'trend', resolution: 'H1', side: 'up' }, 'yes'],
    [{ kind: 'trend', resolution: 'H4', side: 'up' }, 'unknown'],
    [{ kind: 'agreement', side: 'up' }, 'no'],
    [{ kind: 'advice', side: 'up', proven: true }, 'no'],
    [{ kind: 'advice', side: 'up', proven: false }, 'yes'],
    [{ kind: 'economy', side: 'up' }, 'unknown'],
    [{ kind: 'release', hours: 6, due: true }, 'yes'],
    [{ kind: 'release', hours: 2, due: true }, 'no'],
    [{ kind: 'release', hours: 2, due: false }, 'yes'],
    [{ kind: 'stretched', side: 'up' }, 'yes'],
    [{ kind: 'streak', side: 'up', days: 3 }, 'yes'],
    [{ kind: 'level', edge: 'floor', percent: 1 }, 'yes'],
    [{ kind: 'level', edge: 'ceiling', percent: 1 }, 'unknown'],
    [{ kind: 'open' }, 'yes'],
    [{ kind: 'type', types: ['INDICES'] }, 'no'],
  ])('answers %j', (condition, expected) => {
    expect(ask(condition)).toBe(expected);
  });

  it('is sure about a refusal even when another answer is missing', () => {
    expect(
      ask(
        { kind: 'economy', side: 'up' },
        { kind: 'streak', side: 'down', days: 2 },
      ),
    ).toBe('no');
  });

  it('accepts one good answer in any mode', () => {
    const query = scanQuerySchema.parse({
      match: 'any',
      conditions: [{ kind: 'economy', side: 'up' }, { kind: 'open' }],
    });
    expect(matchScan(row, query, DEFAULT_SCANNER_SETTINGS, NOW)).toBe('yes');
  });
});

describe('views', () => {
  it('ships valid ready made views with unique names', () => {
    expect(new Set(READY_VIEWS.map((view) => view.id)).size).toBe(
      READY_VIEWS.length,
    );
  });

  it('refuses unknown conditions', () => {
    expect(
      viewQuerySchema.safeParse({ conditions: [{ kind: 'magic' }] }).success,
    ).toBe(false);
  });
});
