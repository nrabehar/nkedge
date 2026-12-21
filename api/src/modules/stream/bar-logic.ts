import type { PriceSide } from '#/chart/chart.schemas';

export interface LiveBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface BarFrame {
  stepMs: number;
  offsetMs: number;
}

export const bucketOf = (time: number, frame: BarFrame): number =>
  Math.floor((time - frame.offsetMs) / frame.stepMs) * frame.stepMs +
  frame.offsetMs;

export const quotePrice = (
  quote: { bid: number; ask: number },
  side: PriceSide,
): number =>
  side === 'bid'
    ? quote.bid
    : side === 'ask'
      ? quote.ask
      : (quote.bid + quote.ask) / 2;

export const applyPrice = (
  bar: LiveBar | undefined,
  time: number,
  price: number,
  frame: BarFrame,
): LiveBar => {
  const bucket = bucketOf(time, frame);
  if (!bar || bucket > bar.time) {
    return {
      time: bucket,
      open: price,
      high: price,
      low: price,
      close: price,
      volume: 1,
    };
  }
  if (bucket < bar.time) return bar;
  return {
    ...bar,
    high: Math.max(bar.high, price),
    low: Math.min(bar.low, price),
    close: price,
    volume: bar.volume + 1,
  };
};
