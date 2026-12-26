import { analyze, hasErrors, type Candle } from '@nkedge/script';
import { describe, expect, it } from 'vitest';

import { agreesSince, anchorIndex, checkIndex } from './replay-window';
import { runStrategy, type RunTerms } from './script-runner';

const STEP = 60_000;

const SOURCE = `strategy "Cross" { commission: 0.01 }
param fast = 5
param slow = 20
enter long when crossover(sma(close, fast), sma(close, slow)) { stop: close * 0.995, target: close * 1.01 }
enter short when crossunder(sma(close, fast), sma(close, slow)) { stop: close * 1.005, target: close * 0.99 }
`;

const randomWalk = (count: number, seed: number): Candle[] => {
  let state = seed;
  const next = (): number => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
  let price = 100;
  return Array.from({ length: count }, (_, index) => {
    const open = price;
    const close = open * (1 + (next() - 0.5) * 0.004);
    price = close;
    return {
      time: index * STEP,
      open,
      high: Math.max(open, close) * (1 + next() * 0.001),
      low: Math.min(open, close) * (1 - next() * 0.001),
      close,
      volume: 1,
    };
  });
};

const analysis = analyze(SOURCE);

const terms: RunTerms = {
  analysis,
  params: { fast: 5, slow: 20 },
  ticker: 'TEST',
  stepMs: STEP,
  mintick: 0.0001,
  costPercent: 0.005,
};

const replayOf = (candles: readonly Candle[]) => {
  const outcome = runStrategy(terms, candles);
  if (!outcome.ok) throw new Error(outcome.detail);
  return outcome.replay;
};

describe('runStrategy', () => {
  it('compiles the sample strategy', () => {
    expect(hasErrors(analysis)).toBe(false);
  });

  it('gives the same answer every time', () => {
    const candles = randomWalk(2000, 7);
    expect(replayOf(candles)).toEqual(replayOf(candles));
  });

  it('never changes a finished trade when new bars arrive', () => {
    const candles = randomWalk(3000, 11);
    const earlier = replayOf(candles.slice(0, 2000));
    const later = replayOf(candles);
    const finished = earlier.trades.filter(
      (trade) => trade.exitAt !== undefined,
    );
    expect(finished.length).toBeGreaterThan(10);
    for (const trade of finished) {
      expect(later.trades).toContainEqual(trade);
    }
  });

  it('dates trades at the close of the bar that filled them', () => {
    const candles = randomWalk(500, 3);
    const replay = replayOf(candles);
    for (const trade of replay.trades) {
      expect(trade.entryAt % STEP).toBe(0);
      expect(trade.entryAt).toBeGreaterThan(0);
    }
    expect(replay.lastCloseAt).toBe(500 * STEP);
  });

  it('reproduces the full history from a shorter window', () => {
    const candles = randomWalk(6000, 21);
    const reference = replayOf(candles);
    const start = anchorIndex(candles.length, 2000);
    const candidate = replayOf(candles.slice(start));
    const since =
      (candles[checkIndex(candles.length, start)]?.time ?? 0) + STEP;
    expect(agreesSince(reference, candidate, since)).toBe(true);
  });

  it('charges the spread on top of the declared commission', () => {
    const candles = randomWalk(2000, 5);
    const cheap = runStrategy({ ...terms, costPercent: 0 }, candles);
    const dear = runStrategy({ ...terms, costPercent: 0.05 }, candles);
    if (!cheap.ok || !dear.ok) throw new Error('run failed');
    const total = (replay: typeof cheap.replay) =>
      replay.trades.reduce((sum, trade) => sum + (trade.resultPercent ?? 0), 0);
    expect(total(dear.replay)).toBeLessThan(total(cheap.replay));
  });
});
