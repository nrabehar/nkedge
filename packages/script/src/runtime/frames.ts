import { bucketEnd, bucketStart, type Timeframe } from './timeframe';
import type { Candle } from './value';

export interface FrameView {
  readonly timeframe: Timeframe;
  readonly candles: readonly Candle[];
  closed(bar: number): number;
  developing(bar: number): Candle | undefined;
}

const merge = (into: Candle, next: Candle): void => {
  if (next.high > into.high) into.high = next.high;
  if (next.low < into.low) into.low = next.low;
  into.close = next.close;
  into.volume += next.volume;
};

const open = (time: number, from: Candle): Candle => ({
  time,
  open: from.open,
  high: from.high,
  low: from.low,
  close: from.close,
  volume: from.volume,
});

export const aggregate = (
  candles: readonly Candle[],
  timeframe: Timeframe,
): Candle[] => {
  const result: Candle[] = [];
  let current: Candle | undefined;
  for (const candle of candles) {
    const start = bucketStart(candle.time, timeframe);
    if (current && current.time === start) {
      merge(current, candle);
    } else {
      current = open(start, candle);
      result.push(current);
    }
  }
  return result;
};

const developingCandles = (
  chart: readonly Candle[],
  starts: readonly number[],
): Candle[] => {
  const result: Candle[] = [];
  let current: Candle | undefined;
  chart.forEach((candle, bar) => {
    const start = starts[bar] ?? candle.time;
    if (current && current.time === start) {
      merge(current, candle);
    } else {
      current = open(start, candle);
    }
    result.push({ ...current });
  });
  return result;
};

const finer = (chart: readonly Candle[], timeframe: Timeframe): boolean => {
  const first = chart[0];
  const second = chart[1];
  return (
    timeframe.months === 0 &&
    first !== undefined &&
    second !== undefined &&
    timeframe.seconds * 1000 < second.time - first.time
  );
};

export const createFrameView = (
  chart: readonly Candle[],
  timeframe: Timeframe,
  supplied?: readonly Candle[],
): FrameView => {
  const candles = supplied ?? aggregate(chart, timeframe);
  const closedIndex: number[] = [];
  const starts: number[] = [];
  const pointers: number[] = [];
  let pointer = -1;
  for (const candle of chart) {
    while (
      pointer + 1 < candles.length &&
      (candles[pointer + 1]?.time ?? Infinity) <= candle.time
    ) {
      pointer += 1;
    }
    pointers.push(pointer);
    const latest = candles[pointer];
    const stillOpen =
      latest !== undefined && bucketEnd(latest.time, timeframe) > candle.time;
    closedIndex.push(stillOpen ? pointer - 1 : pointer);
    starts.push(
      stillOpen && latest ? latest.time : bucketStart(candle.time, timeframe),
    );
  }
  const partials = finer(chart, timeframe)
    ? chart.map((_, bar) => candles[pointers[bar] ?? -1])
    : developingCandles(chart, starts);
  return {
    timeframe,
    candles,
    closed: (bar) => closedIndex[bar] ?? -1,
    developing: (bar) => partials[bar],
  };
};
