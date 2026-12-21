import type { ChartCandle } from './chart.types';

const MIN_STEP_MS = 120_000;
const MAX_STEP_MS = 4 * 3_600_000;

export const formingBucket = (
  resolutionMs: number,
  now: number,
): number | undefined =>
  resolutionMs >= MIN_STEP_MS && resolutionMs <= MAX_STEP_MS
    ? Math.floor(now / resolutionMs) * resolutionMs
    : undefined;

export const needsForming = (
  bucket: number | undefined,
  lastStored: number | undefined,
  from: number | undefined,
): bucket is number =>
  bucket !== undefined &&
  (lastStored === undefined || lastStored < bucket) &&
  (from === undefined || from <= bucket);

export const formingCandle = (
  finer: readonly ChartCandle[],
  bucket: number,
): ChartCandle | undefined => {
  const first = finer[0];
  const last = finer.at(-1);
  if (!first || !last) return undefined;
  return {
    time: bucket,
    open: first.open,
    high: Math.max(...finer.map((candle) => candle.high)),
    low: Math.min(...finer.map((candle) => candle.low)),
    close: last.close,
    volume: finer.reduce((sum, candle) => sum + candle.volume, 0),
  };
};
