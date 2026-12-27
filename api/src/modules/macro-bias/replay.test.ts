import { describe, expect, it } from 'vitest';

import { readBiasSettings } from './bias-settings';
import { COMBINED, forwardReturn, replaySamples, sampleTimes } from './replay';

const HOUR = 3_600_000;
const T0 = Date.parse('2026-06-01T00:00:00Z');
const SETTINGS = readBiasSettings({});

describe('replay', () => {
  const prices = Array.from({ length: 48 }, (_, i) => ({
    at: T0 + i * HOUR,
    price: 100 + i,
  }));

  it('measures log returns between two known prices', () => {
    expect(forwardReturn(prices, T0, 2 * HOUR, HOUR)).toBeCloseTo(
      Math.log(102 / 100),
    );
  });

  it('skips returns across a market gap', () => {
    const gapped = prices.filter((point) => point.at < T0 + 10 * HOUR);
    expect(
      forwardReturn(gapped, T0 + 5 * HOUR, 20 * HOUR, 2 * HOUR),
    ).toBeUndefined();
  });

  it('keeps every sample time far enough from now for the longest horizon', () => {
    const now = T0 + 30 * 24 * HOUR;
    const times = sampleTimes(now, {
      ...SETTINGS.validation,
      lookbackDays: 30,
    });
    expect(times.at(-1)! + 1440 * 60_000).toBeLessThanOrEqual(now);
    expect(times[1] - times[0]).toBe(HOUR);
  });

  it('pairs factor differences with forward returns', () => {
    const series = {
      key: 'kalshi:KXFEDDECISION#1',
      subject: 'USD',
      kind: 'policy_expectation',
      observations: [
        {
          period: T0,
          value: 25,
          firstValue: 25,
          availableAt: T0,
          revisedAt: null,
        },
      ],
    };
    const samples = replaySamples(
      { events: [], upcoming: [], series: [series], tones: [] },
      [{ pair: { base: 'EUR', quote: 'USD' }, prices }],
      [T0 + HOUR],
      SETTINGS,
    );
    const expectation = samples.get('expectations')?.get(60);
    expect(expectation).toHaveLength(1);
    expect(expectation?.[0]?.signal).toBeCloseTo(-Math.tanh(1) / 2);
    expect(samples.get(COMBINED)?.get(60)).toHaveLength(1);
    expect(samples.get('surprise')?.get(60)).toHaveLength(0);
  });
});
