import { describe, expect, it } from 'vitest';

import {
  DEFAULT_ANALYSIS_SETTINGS as SETTINGS,
  mergeAnalysisSettings,
  readAnalysisSettings,
} from './analysis-settings';
import { readFrame, WARMUP_BARS } from './frame-reading';
import { deviation, ema, rsi, type Bar } from './indicators';
import { combineScores, proveReadings } from './proof';
import { levelsOf, nearestLevels } from './swings';
import { decide } from './verdict';

const STEP = 60_000;

const barsOf = (closes: readonly number[], spread = 0): Bar[] =>
  closes.map((close, index) => ({
    time: index * STEP,
    high: close + 1,
    low: close - 1,
    close,
    spread,
  }));

const wave = (count: number, drift: number): number[] =>
  Array.from(
    { length: count },
    (_, index) => 1000 + index * drift + Math.sin(index / 4) * 3,
  );

const noise = (count: number): number[] => {
  let seed = 7;
  let price = 1000;
  return Array.from({ length: count }, () => {
    seed = (seed * 16_807) % 2_147_483_647;
    price += seed / 2_147_483_647 - 0.5;
    return price;
  });
};

describe('indicators', () => {
  it('match known values', () => {
    expect(ema([1, 2, 3], 3)).toEqual([1, 1.5, 2.25]);
    expect(rsi([1, 2, 3, 4], 14).at(-1)).toBe(100);
    expect(rsi([5, 5, 5], 14).at(-1)).toBe(50);
    expect(deviation([1, 2, 3, 4], 2).at(-1)).toBeCloseTo(1);
  });
});

describe('frame reading', () => {
  it('leans with a steady move and stays bounded', () => {
    const up = readFrame(barsOf(wave(400, 0.5)), SETTINGS.weights);
    const down = readFrame(barsOf(wave(400, -0.5)), SETTINGS.weights);
    expect(up.at(-1)?.score).toBeGreaterThan(0.2);
    expect(down.at(-1)?.score).toBeLessThan(-0.2);
    for (const { score } of [...up, ...down])
      expect(Math.abs(score)).toBeLessThanOrEqual(1);
  });

  it('needs enough history', () => {
    const bars = barsOf(wave(WARMUP_BARS - 1, 1));
    expect(readFrame(bars, SETTINGS.weights)).toEqual([]);
  });

  it('never looks ahead: later bars do not change earlier readings', () => {
    const closes = noise(500);
    const whole = readFrame(barsOf(closes), SETTINGS.weights);
    const early = readFrame(barsOf(closes.slice(0, 350)), SETTINGS.weights);
    expect(whole.slice(0, early.length)).toEqual(early);
  });
});

describe('proof', () => {
  const rules = { ...SETTINGS, horizonBars: 4, minCases: 30 };
  const prove = (closes: readonly number[], spread = 0) => {
    const bars = barsOf(closes, spread);
    const readings = readFrame(bars, SETTINGS.weights);
    return proveReadings(
      bars,
      [{ stepMs: STEP, weight: 1, readings }],
      rules,
      0,
    );
  };

  it('accepts a real trend and rejects the same trend once costs eat it', () => {
    expect(prove(wave(4000, 0.8))).toMatchObject({ passed: true });
    expect(prove(wave(4000, 0.8), 50)).toMatchObject({
      passed: false,
      hitRate: 0,
    });
  });

  it('does not find an edge in random prices', () => {
    expect(prove(noise(6000), 0.2)?.passed).toBe(false);
  });

  it('only uses bars already closed on longer frames', () => {
    const bars = barsOf(noise(1500));
    const readings = readFrame(bars, SETTINGS.weights);
    const future = {
      stepMs: STEP * 10_000,
      weight: 1,
      readings: readings.map((item) => ({ ...item, score: 1 })),
    };
    const base = { stepMs: STEP, weight: 1, readings };
    expect(proveReadings(bars, [base, future], rules, 0)?.cases).toBe(0);
  });

  it('weights the frames', () => {
    expect(
      combineScores([
        { score: 1, weight: 3 },
        { score: -1, weight: 1 },
      ]),
    ).toBe(0.5);
    expect(combineScores([])).toBe(0);
  });
});

describe('levels', () => {
  it('groups nearby turns and picks the closest repeated ones', () => {
    const levels = levelsOf(barsOf(wave(200, 0)), 0.5);
    const { support, resistance } = nearestLevels(levels, 1000);
    expect(support?.price).toBeCloseTo(996, 0);
    expect(resistance?.price).toBeCloseTo(1004, 0);
    expect(support?.touches).toBeGreaterThan(2);
    expect(nearestLevels([], 1)).toEqual({ support: null, resistance: null });
  });
});

describe('verdict', () => {
  const calm = { score: 0, computedAt: null, blackout: null };
  const news = { title: 'CPI', until: '2026-01-01T00:00:00Z' };

  it('follows the score', () => {
    expect(decide(0.3, calm, SETTINGS)).toMatchObject({
      verdict: 'up',
      strong: false,
    });
    expect(decide(-0.7, undefined, SETTINGS)).toMatchObject({
      verdict: 'down',
      strong: true,
    });
    expect(decide(0.1, calm, SETTINGS).verdict).toBe('neutral');
  });

  it('waits around important news and yields to a proven opposite economy', () => {
    expect(decide(0.8, { ...calm, blackout: news }, SETTINGS)).toMatchObject({
      verdict: 'wait',
      reason: 'news',
    });
    expect(decide(0.8, { ...calm, score: -0.5 }, SETTINGS)).toMatchObject({
      verdict: 'neutral',
      reason: 'economy_against',
    });
  });
});

describe('settings', () => {
  it('refuses contradictions and falls back to defaults', () => {
    expect(mergeAnalysisSettings(SETTINGS, { leanAt: 0.8 })).toBeUndefined();
    expect(
      mergeAnalysisSettings(SETTINGS, {
        frames: [
          { resolution: 'H1', weight: 1 },
          { resolution: 'H1', weight: 2 },
        ],
      }),
    ).toBeUndefined();
    expect(readAnalysisSettings({ horizonBars: 8 }).horizonBars).toBe(8);
    expect(readAnalysisSettings('broken')).toEqual(SETTINGS);
  });
});
