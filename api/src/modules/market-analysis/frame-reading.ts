import type { AnalysisSettings } from './analysis-settings';
import { atr, clamp, deviation, ema, rsi, type Bar } from './indicators';
import { confirmedAt } from './swings';

export const WARMUP_BARS = 210;

export interface FrameReading {
  time: number;
  close: number;
  atr: number;
  rsi: number;
  trend: number;
  momentum: number;
  structure: number;
  stretch: number;
  score: number;
}

type Weights = AnalysisSettings['weights'];

const structureScore = (
  highs: readonly number[],
  lows: readonly number[],
  close: number,
): number => {
  const [olderHigh, high] = highs;
  const [olderLow, low] = lows;
  if (
    high === undefined ||
    olderHigh === undefined ||
    low === undefined ||
    olderLow === undefined
  )
    return 0;
  const steps = (Math.sign(high - olderHigh) + Math.sign(low - olderLow)) / 2;
  const broken = close > high ? 1 : close < low ? -1 : 0;
  return clamp(broken === 0 ? steps * 0.7 : (steps + broken) / 2 + broken / 4);
};

const push = (list: number[], value: number): number[] => [
  ...list.slice(-1),
  value,
];

export const readFrame = (
  bars: readonly Bar[],
  weights: Weights,
): FrameReading[] => {
  const closes = bars.map((bar) => bar.close);
  const range = atr(bars, 14);
  const strength = rsi(closes, 14);
  const fast = ema(closes, 21);
  const middle = ema(closes, 50);
  const slow = ema(closes, 200);
  const short = ema(closes, 12);
  const long = ema(closes, 26);
  const macd = short.map((value, index) => value - (long[index] ?? 0));
  const signal = ema(macd, 9);
  const away = deviation(closes, 20);
  const total =
    weights.trend + weights.momentum + weights.structure + weights.stretch;
  let highs: number[] = [];
  let lows: number[] = [];
  const readings: FrameReading[] = [];
  for (const [index, bar] of bars.entries()) {
    for (const swing of confirmedAt(bars, index)) {
      if (swing.kind === 'high') highs = push(highs, swing.price);
      else lows = push(lows, swing.price);
    }
    const unit = range[index] ?? 0;
    if (index < WARMUP_BARS - 1 || unit <= 0) continue;
    const at = (list: readonly number[]): number => list[index] ?? 0;
    const trend =
      (Math.tanh((bar.close - at(middle)) / unit / 2) +
        Math.tanh((at(fast) - at(middle)) / unit) +
        Math.tanh((at(middle) - at(slow)) / unit / 2)) /
      3;
    const momentum =
      (clamp((at(strength) - 50) / 20) +
        clamp(((at(macd) - at(signal)) / unit) * 4)) /
      2;
    const structure = structureScore(highs, lows, bar.close);
    const stretch =
      -Math.sign(at(away)) * clamp(Math.max(0, Math.abs(at(away)) - 2));
    readings.push({
      time: bar.time,
      close: bar.close,
      atr: unit,
      rsi: at(strength),
      trend,
      momentum,
      structure,
      stretch,
      score:
        (trend * weights.trend +
          momentum * weights.momentum +
          structure * weights.structure +
          stretch * weights.stretch) /
        total,
    });
  }
  return readings;
};
