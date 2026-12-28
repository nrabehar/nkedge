export interface PathBar {
  time: number;
  high: number;
  low: number;
  close: number;
}

export interface SignalPath {
  bestPercent: number;
  worstPercent: number;
  prices: { time: number; price: number }[];
}

const POINTS = 80;

export const signalPath = (
  side: string,
  entryPrice: number,
  bars: readonly PathBar[],
): SignalPath | null => {
  if (bars.length === 0 || entryPrice <= 0) return null;
  const move = (price: number): number =>
    (side === 'short' ? entryPrice - price : price - entryPrice) *
    (100 / entryPrice);
  const reached = bars.flatMap((bar) => [move(bar.high), move(bar.low)]);
  const every = Math.max(1, Math.ceil(bars.length / POINTS));
  return {
    bestPercent: Math.max(0, ...reached),
    worstPercent: Math.min(0, ...reached),
    prices: bars
      .filter((_, index) => index % every === 0 || index === bars.length - 1)
      .map((bar) => ({ time: bar.time, price: bar.close })),
  };
};
