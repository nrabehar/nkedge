import type { ChartCandle } from './chart.types';

export interface SessionBar extends ChartCandle {
  end: number;
}

const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;
const MONDAY_ORIGIN_MS = 4 * DAY_MS;
const BREAK_SHARE = 4;
const CLOSURE_MS = 3_600_000;

export const gridStart = (time: number, targetMs: number): number => {
  const origin = targetMs % WEEK_MS === 0 ? MONDAY_ORIGIN_MS : 0;
  return origin + Math.floor((time - origin) / targetMs) * targetMs;
};

export const aggregateBySession = (
  base: readonly ChartCandle[],
  baseMs: number,
  targetMs: number,
): SessionBar[] => {
  const threshold = Math.max(baseMs, targetMs / BREAK_SHARE, CLOSURE_MS);
  const bars: SessionBar[] = [];
  let anchor = 0;
  let previousEnd: number | undefined;
  for (const candle of base) {
    const candleEnd = candle.time + baseMs;
    const opening =
      previousEnd === undefined || candle.time - previousEnd >= threshold;
    if (opening) {
      anchor =
        previousEnd === undefined
          ? gridStart(candle.time, targetMs)
          : candle.time;
    }
    previousEnd = candleEnd;
    const start =
      anchor + Math.floor((candle.time - anchor) / targetMs) * targetMs;
    const current = bars.at(-1);
    if (current && !opening && current.time === start) {
      current.high = Math.max(current.high, candle.high);
      current.low = Math.min(current.low, candle.low);
      current.close = candle.close;
      current.volume += candle.volume;
      current.end = Math.min(start + targetMs, candleEnd);
      continue;
    }
    bars.push({
      time: start,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      volume: candle.volume,
      end: Math.min(start + targetMs, candleEnd),
    });
  }
  const last = bars.at(-1);
  if (last) last.end = last.time + targetMs;
  return bars;
};
