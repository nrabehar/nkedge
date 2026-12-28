import { describe, expect, it } from 'vitest';

import {
  correlationTStat,
  decay,
  spearman,
  standardDeviation,
} from './bias-math';
import type { BiasEvent, BiasSeries } from './bias-dataset';
import { mergeBiasSettings, readBiasSettings } from './bias-settings';
import { blackoutFor } from './blackout';
import { scoreEvents, surpriseAt } from './event-surprise';
import { gatedWeights, pairBias } from './pair-bias';
import {
  contrarianScore,
  expectationsAt,
  positioningAt,
  ratesAt,
  fundingAt,
  geoAt,
  riskAt,
} from './series-factors';
import { pairOf } from './subject-pairs';
import { validate } from './validation';

const SETTINGS = readBiasSettings({});
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const T0 = Date.parse('2026-06-01T00:00:00Z');

describe('bias math', () => {
  it('halves a weight after one half-life', () => {
    expect(decay(HOUR, HOUR)).toBeCloseTo(0.5);
  });

  it('ranks monotonic relationships as perfectly correlated', () => {
    expect(spearman([1, 2, 3, 4], [10, 40, 90, 160])).toBeCloseTo(1);
    expect(spearman([1, 2, 3, 4], [4, 3, 2, 1])).toBeCloseTo(-1);
  });

  it('computes a sample standard deviation and t statistic', () => {
    expect(standardDeviation([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3);
    expect(correlationTStat(0.1, 402)).toBeCloseTo(2.01, 2);
  });
});

describe('bias settings', () => {
  it('rejects a gate horizon that is never validated', () => {
    const patch = {
      validation: { ...SETTINGS.validation, gateHorizonMinutes: 30 },
    };
    expect(mergeBiasSettings(SETTINGS, patch)).toBe(
      'gate_horizon_not_validated',
    );
  });

  it('keeps saved choices when a newer version adds a factor', () => {
    const { geo: _geo, ...older } = SETTINGS;
    const { geo: _weight, ...olderWeights } = SETTINGS.weights;
    const stored = {
      ...older,
      everySeconds: 120,
      weights: { ...olderWeights, rates: 2 },
      risk: { ...SETTINGS.risk, havens: { JPY: 1 } },
    };
    const read = readBiasSettings(stored);
    expect(read.everySeconds).toBe(120);
    expect(read.weights.rates).toBe(2);
    expect(read.weights.geo).toBe(SETTINGS.weights.geo);
    expect(read.risk.havens).toEqual({ JPY: 1 });
    expect(read.geo).toEqual(SETTINGS.geo);
  });

  it('falls back to defaults when the stored values are broken', () => {
    expect(readBiasSettings({ everySeconds: -1 }).everySeconds).toBe(60);
  });
});

describe('subject pairs', () => {
  it('splits six letter codes and honours aliases', () => {
    expect(pairOf('EURUSD', SETTINGS.aliases)).toEqual({
      base: 'EUR',
      quote: 'USD',
    });
    expect(pairOf('eur/jpy', SETTINGS.aliases)).toEqual({
      base: 'EUR',
      quote: 'JPY',
    });
    expect(pairOf('US500', SETTINGS.aliases)).toEqual({
      base: 'SPX',
      quote: 'USD',
    });
    expect(pairOf('APPLE', SETTINGS.aliases)).toBeUndefined();
  });
});

const release = (
  index: number,
  actual: number,
  patch: Partial<BiasEvent> = {},
): BiasEvent => ({
  sourceId: 's',
  code: 'NFP',
  title: 'Non Farm Payrolls',
  subject: 'USD',
  importance: 3,
  scheduledAt: new Date(T0 + index * DAY),
  actualAt: new Date(T0 + index * DAY),
  firstActual: actual,
  consensus: 100,
  consensusAt: new Date(T0 + index * DAY - HOUR),
  ...patch,
});

const history = (): BiasEvent[] =>
  Array.from({ length: 10 }, (_, index) =>
    release(index, index % 2 === 0 ? 110 : 90),
  );

describe('event surprise', () => {
  it('scores a release once enough history exists', () => {
    const scored = scoreEvents(
      [...history(), release(10, 130)],
      SETTINGS.surprise,
    );
    expect(scored).toHaveLength(3);
    expect(scored.at(-1)?.z).toBeCloseTo(2.85, 2);
  });

  it('inverts indicators where a higher print is bad news', () => {
    const events = [
      ...history().map((event) => ({
        ...event,
        title: 'Unemployment Rate',
        code: 'U',
      })),
      release(10, 130, { title: 'Unemployment Rate', code: 'U' }),
    ];
    expect(scoreEvents(events, SETTINGS.surprise).at(-1)?.z).toBeLessThan(0);
  });

  it('ignores untrusted consensus when asked to', () => {
    const settings = { ...SETTINGS.surprise, trustBackfilledConsensus: false };
    const events = [...history(), release(10, 130, { consensusAt: null })];
    expect(
      scoreEvents(events, settings).every(
        (event) => event.knownAt < T0 + 10 * DAY,
      ),
    ).toBe(true);
  });

  it('only uses releases known at the evaluated time and decays them', () => {
    const scored = scoreEvents(
      [...history(), release(10, 130)],
      SETTINGS.surprise,
    );
    const before = surpriseAt(scored, T0 + 10 * DAY - 1, SETTINGS.surprise).get(
      'USD',
    );
    const at = surpriseAt(scored, T0 + 10 * DAY, SETTINGS.surprise).get('USD');
    const later = surpriseAt(scored, T0 + 12 * DAY, SETTINGS.surprise).get(
      'USD',
    );
    expect(at!.value).toBeGreaterThan(before?.value ?? -1);
    expect(later!.value).toBeLessThan(at!.value);
    expect(at!.drivers[0]?.title).toBe('Non Farm Payrolls');
  });
});

const daily = (
  key: string,
  subject: string,
  kind: string,
  values: number[],
  lagMs = 0,
): BiasSeries => ({
  key,
  subject,
  kind,
  observations: values.map((value, index) => ({
    period: T0 + index * DAY,
    value,
    firstValue: value,
    availableAt: T0 + index * DAY + lagMs,
    revisedAt: null,
  })),
});

describe('series factors', () => {
  it('turns a rising two year yield into a positive rates factor', () => {
    const series = daily(
      'us-treasury:2 Yr',
      'USD',
      'yield',
      Array.from({ length: 30 }, (_, i) => 4 + i * 0.01),
    );
    const value = ratesAt([series], T0 + 29 * DAY, SETTINGS.rates).get('USD');
    expect(value).toBeCloseTo(Math.tanh(20 / 25), 5);
  });

  it('does not use values that were not published yet', () => {
    const series = daily(
      'us-treasury:2 Yr',
      'USD',
      'yield',
      Array.from({ length: 30 }, (_, i) => 4 + i * 0.01),
      2 * DAY,
    );
    const value = ratesAt([series], T0 + 29 * DAY, SETTINGS.rates).get('USD');
    expect(value).toBeCloseTo(Math.tanh(18 / 25), 5);
    expect(
      ratesAt([series], T0 + DAY, SETTINGS.rates).get('USD'),
    ).toBeUndefined();
  });

  it('uses the first published value until a revision is public', () => {
    const series = daily(
      'us-treasury:2 Yr',
      'USD',
      'yield',
      Array.from({ length: 30 }, () => 4),
    );
    const last = series.observations.at(-1)!;
    const revised: BiasSeries = {
      ...series,
      observations: [
        ...series.observations.slice(0, -1),
        { ...last, value: 5, revisedAt: last.availableAt + DAY },
      ],
    };
    expect(
      ratesAt([revised], last.availableAt, SETTINGS.rates).get('USD'),
    ).toBe(0);
    expect(
      ratesAt([revised], last.availableAt + DAY, SETTINGS.rates).get('USD'),
    ).toBeGreaterThan(0);
  });

  it('reads fresh policy expectations and drops stale ones', () => {
    const series = daily(
      'kalshi:KXFEDDECISION#1',
      'USD',
      'policy_expectation',
      [-25],
    );
    expect(
      expectationsAt([series], T0 + HOUR, SETTINGS.expectations).get('USD'),
    ).toBeCloseTo(Math.tanh(-1));
    expect(
      expectationsAt([series], T0 + 3 * DAY, SETTINGS.expectations).size,
    ).toBe(0);
  });

  it('spreads a volatility spike to safe havens and risk currencies', () => {
    const values = [...Array.from({ length: 40 }, (_, i) => 15 + (i % 3)), 35];
    const risk = riskAt(
      [daily('cboe:VIX', 'USD', 'volatility', values)],
      T0 + 40 * DAY,
      SETTINGS.risk,
    );
    expect(risk.get('JPY')).toBeGreaterThan(0.5);
    expect(risk.get('AUD')).toBeLessThan(-0.4);
  });

  it('reads an inverted volatility curve as stress even when the level is flat', () => {
    const calm = Array.from({ length: 40 }, (_, i) => 18 + (i % 3) * 0.1);
    const front = [...calm, 18];
    const back = [...calm.map((value) => value + 3), 15];
    const settings = {
      ...SETTINGS.risk,
      refs: [],
      curves: [{ front: 'cboe:VIX', back: 'cboe:VIX3M' }],
    };
    const risk = riskAt(
      [
        daily('cboe:VIX', 'USD', 'volatility', front),
        daily('cboe:VIX3M', 'USD', 'volatility', back),
      ],
      T0 + 40 * DAY,
      settings,
    );
    expect(risk.get('JPY')).toBeGreaterThan(0.5);
    expect(risk.get('SPX')).toBeLessThan(-0.5);
    expect(
      riskAt(
        [daily('cboe:VIX', 'USD', 'volatility', front)],
        T0 + 40 * DAY,
        settings,
      ).size,
    ).toBe(0);
  });

  it('sends a lasting rise in geopolitical risk to safe havens', () => {
    const calm = Array.from({ length: 120 }, (_, i) => 100 + (i % 5));
    const values = [...calm, ...Array.from({ length: 7 }, () => 180)];
    const geo = geoAt(
      [daily('gpr:GPRD', 'GLOBAL', 'uncertainty', values)],
      T0 + 127 * DAY,
      SETTINGS.geo,
    );
    expect(geo.get('XAU')).toBeGreaterThan(0.6);
    expect(geo.get('SPX')).toBeLessThan(-0.5);
    const spike = geoAt(
      [daily('gpr:GPRD', 'GLOBAL', 'uncertainty', [...calm, 180])],
      T0 + 121 * DAY,
      SETTINGS.geo,
    );
    expect(spike.get('XAU')!).toBeLessThan(geo.get('XAU')!);
    expect(
      geoAt(
        [daily('gpr:GPRD', 'GLOBAL', 'uncertainty', calm.slice(0, 30))],
        T0 + 30 * DAY,
        SETTINGS.geo,
      ).size,
    ).toBe(0);
  });

  it('fades crowded positioning only at the extremes', () => {
    expect(contrarianScore(95, 10)).toBeCloseTo(-0.5);
    expect(contrarianScore(3, 10)).toBeCloseTo(0.7);
    expect(contrarianScore(50, 10)).toBe(0);
    const weekly: BiasSeries = {
      ...daily('cftc:x', 'XAG', 'positioning', []),
      observations: Array.from({ length: 60 }, (_, i) => ({
        period: T0 + i * 7 * DAY,
        value: i === 59 ? -1 : Math.sin(i),
        firstValue: i === 59 ? -1 : Math.sin(i),
        availableAt: T0 + i * 7 * DAY + 3 * DAY,
        revisedAt: null,
      })),
    };
    expect(
      positioningAt(
        [weekly],
        T0 + 59 * 7 * DAY + 3 * DAY,
        SETTINGS.positioning,
      ).get('XAG'),
    ).toBe(1);
  });

  it('fades funding only when it is extreme for its own history', () => {
    const prints = (last: number[]): BiasSeries => ({
      ...daily('crypto-funding:binance:BTCUSDT', 'BTC', 'funding', []),
      observations: [
        ...Array.from({ length: 300 }, (_, i) => 0.01 + (i % 7) * 0.002),
        ...last,
      ].map((value, i) => ({
        period: T0 + i * 8 * HOUR,
        value,
        firstValue: value,
        availableAt: T0 + i * 8 * HOUR,
        revisedAt: null,
      })),
    });
    const at = T0 + 302 * 8 * HOUR;
    const crowded = fundingAt(
      [prints([0.08, 0.09, 0.1])],
      at,
      SETTINGS.funding,
    );
    expect(crowded.get('BTC')).toBeLessThan(-0.8);
    const normal = fundingAt(
      [prints([0.016, 0.016, 0.016])],
      at,
      SETTINGS.funding,
    );
    expect(normal.get('BTC')).toBe(0);
    const stale = fundingAt([prints([0.08])], at + 3 * DAY, SETTINGS.funding);
    expect(stale.size).toBe(0);
  });
});

describe('pair bias', () => {
  it('compares base and quote factor by factor', () => {
    const bias = pairBias(
      { surprise: 0.8, rates: 0.2 },
      { surprise: -0.4 },
      SETTINGS.weights,
    );
    expect(bias.contributions.surprise).toBeCloseTo(0.6);
    expect(bias.contributions.rates).toBeCloseTo(0.1);
    expect(bias.score).toBeCloseTo(Math.tanh(0.7));
  });

  it('zeroes factors that failed validation when gating is enforced', () => {
    const weights = gatedWeights(SETTINGS.weights, new Set(['rates']), true);
    expect(weights.surprise).toBe(0);
    expect(weights.rates).toBe(1);
    expect(gatedWeights(SETTINGS.weights, new Set(), false)).toEqual(
      SETTINGS.weights,
    );
  });
});

describe('blackout', () => {
  const now = new Date('2026-12-04T13:27:00Z');
  const nfp = {
    subject: 'USD',
    title: 'Non Farm Payrolls',
    importance: 3,
    scheduledAt: new Date('2026-12-04T13:30:00Z'),
  };

  it('blocks entries just before a high impact release on either leg', () => {
    const hit = blackoutFor(
      { base: 'EUR', quote: 'USD' },
      [nfp],
      now,
      SETTINGS.blackout,
    );
    expect(hit?.until).toBe('2026-12-04T13:40:00.000Z');
  });

  it('ignores unrelated or minor releases', () => {
    expect(
      blackoutFor({ base: 'EUR', quote: 'JPY' }, [nfp], now, SETTINGS.blackout),
    ).toBeUndefined();
    expect(
      blackoutFor(
        { base: 'EUR', quote: 'USD' },
        [{ ...nfp, importance: 2 }],
        now,
        SETTINGS.blackout,
      ),
    ).toBeUndefined();
  });
});

const samples = (noise: (i: number) => number) =>
  Array.from({ length: 2000 }, (_, i) => {
    const signal = Math.sin(i * 1.7);
    return { at: T0 + i * HOUR, signal, forward: signal * 0.001 + noise(i) };
  });

describe('validation', () => {
  it('passes a signal with a stable out of sample relationship', () => {
    const result = validate(
      samples((i) => Math.cos(i * 3.1) * 0.002),
      60,
      SETTINGS.validation,
    );
    expect(result.ic).toBeGreaterThan(0.2);
    expect(result.passed).toBe(true);
    expect(result.folds).toHaveLength(5);
  });

  it('rejects a signal unrelated to future returns', () => {
    const noise = Array.from(
      { length: 2000 },
      (_, i) => (Math.sin(i * 12.9898) * 43_758.5453) % 1,
    );
    const result = validate(
      samples(() => 0).map((sample, i) => ({ ...sample, forward: noise[i] })),
      60,
      SETTINGS.validation,
    );
    expect(result.passed).toBe(false);
  });

  it('discounts overlapping horizons in the t statistic', () => {
    const data = samples((i) => Math.cos(i * 3.1) * 0.002);
    const hourly = validate(data, 60, SETTINGS.validation);
    const longer = validate(data, 1440, SETTINGS.validation);
    expect(longer.tStat).toBeLessThan(hourly.tStat);
  });
});
