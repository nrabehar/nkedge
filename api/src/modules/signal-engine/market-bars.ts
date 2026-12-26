import type { Candle } from '@nkedge/script';

export interface QuotedBar {
  time: number;
  bidOpen: number;
  bidHigh: number;
  bidLow: number;
  bidClose: number;
  askOpen: number;
  askHigh: number;
  askLow: number;
  askClose: number;
  volume: number;
}

const middle = (bid: number, ask: number): number => (bid + ask) / 2;

export const toMidCandle = (bar: QuotedBar): Candle => ({
  time: bar.time,
  open: middle(bar.bidOpen, bar.askOpen),
  high: middle(bar.bidHigh, bar.askHigh),
  low: middle(bar.bidLow, bar.askLow),
  close: middle(bar.bidClose, bar.askClose),
  volume: bar.volume,
});

const decimalsOf = (text: string): number => {
  const point = text.indexOf('.');
  return point === -1 ? 0 : text.length - point - 1;
};

export const mintickOf = (prices: readonly string[]): number =>
  10 ** -prices.reduce((most, text) => Math.max(most, decimalsOf(text)), 0);

export const closedBars = <Bar extends { time: number }>(
  bars: readonly Bar[],
  stepMs: number,
  now: number,
): Bar[] => bars.filter((bar) => bar.time + stepMs <= now);

const median = (values: readonly number[]): number => {
  const sorted = values.toSorted((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return 0;
  return sorted.length % 2 === 1
    ? (sorted[half] ?? 0)
    : ((sorted[half - 1] ?? 0) + (sorted[half] ?? 0)) / 2;
};

export const halfSpreadPercent = (bars: readonly QuotedBar[]): number =>
  median(
    bars
      .filter((bar) => bar.askClose >= bar.bidClose && bar.bidClose > 0)
      .map(
        (bar) =>
          ((bar.askClose - bar.bidClose) /
            2 /
            middle(bar.bidClose, bar.askClose)) *
          100,
      ),
  );

interface Span {
  from: number;
  to: number;
}

const spanHolding = (
  covered: readonly Span[],
  time: number,
): Span | undefined =>
  covered.find((span) => span.from <= time && time <= span.to);

export const continuousTail = <Bar extends { time: number }>(
  bars: readonly Bar[],
  covered: readonly Span[],
): Bar[] => {
  for (let index = bars.length - 1; index > 0; index -= 1) {
    const current = bars[index];
    const previous = bars[index - 1];
    if (!current || !previous) break;
    const span = spanHolding(covered, previous.time);
    if (!span || span.to < current.time) return bars.slice(index);
  }
  return [...bars];
};
