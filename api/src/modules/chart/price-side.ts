import type { Candle } from '$prisma/client';
import type { PriceSide } from './chart.schemas';
import type { ChartCandle } from './chart.types';

export const toChartCandle = (row: Candle, side: PriceSide): ChartCandle => {
  const pick = (bid: unknown, ask: unknown): number => {
    const low = Number(bid);
    const high = Number(ask);
    if (side === 'bid') return low;
    if (side === 'ask') return high;
    return (low + high) / 2;
  };
  return {
    time: row.time.getTime(),
    open: pick(row.bidOpen, row.askOpen),
    high: pick(row.bidHigh, row.askHigh),
    low: pick(row.bidLow, row.askLow),
    close: pick(row.bidClose, row.askClose),
    volume: row.volume,
  };
};
