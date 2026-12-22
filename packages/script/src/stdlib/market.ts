import type { CallContext } from '../runtime/context';
import { MISSING, type Candle } from '../runtime/value';
import { BOOL, INT, NUMBER, TEXT } from '../semantic/types';
import type { ValueSpec } from './spec';

export const SOURCE_NAMES = [
  'open',
  'high',
  'low',
  'close',
  'volume',
  'mid',
  'typical',
  'average',
  'weighted',
] as const;

type Reader = (candle: Candle) => number;

const READERS: Readonly<Record<string, Reader>> = {
  open: (candle) => candle.open,
  high: (candle) => candle.high,
  low: (candle) => candle.low,
  close: (candle) => candle.close,
  volume: (candle) => candle.volume,
  time: (candle) => candle.time,
  mid: (candle) => (candle.high + candle.low) / 2,
  typical: (candle) => (candle.high + candle.low + candle.close) / 3,
  average: (candle) =>
    (candle.open + candle.high + candle.low + candle.close) / 4,
  weighted: (candle) => (candle.high + candle.low + 2 * candle.close) / 4,
};

export const readSource = (
  name: string,
  context: CallContext,
  offset = 0,
): number => {
  const reader = READERS[name];
  const candle = context.runtime.candles[context.bar - offset];
  return reader && candle ? reader(candle) : MISSING;
};

const SUMMARIES: Readonly<Record<string, string>> = {
  open: 'Opening price of the bar',
  high: 'Highest price of the bar',
  low: 'Lowest price of the bar',
  close: 'Closing price of the bar',
  volume: 'Traded volume of the bar',
  time: 'Opening time of the bar, in milliseconds',
  mid: '(high + low) / 2',
  typical: '(high + low + close) / 3',
  average: '(open + high + low + close) / 4',
  weighted: '(high + low + 2 × close) / 4',
};

const candleSeries = (
  name: string,
  type: ValueSpec['type'] = NUMBER,
): ValueSpec => ({
  name,
  category: 'market',
  summary: SUMMARIES[name] ?? '',
  type,
  qualifier: 'bar',
  read: (context) => readSource(name, context),
  history: (context, offset) => readSource(name, context, offset),
});

const isLast = (context: CallContext): boolean =>
  context.bar === context.runtime.candles.length - 1;

const barFlag = (
  name: string,
  summary: string,
  test: (context: CallContext) => boolean,
): ValueSpec => ({
  name,
  category: 'market',
  summary,
  type: BOOL,
  qualifier: 'bar',
  read: test,
});

const fixed = (
  name: string,
  summary: string,
  type: ValueSpec['type'],
  read: ValueSpec['read'],
): ValueSpec => ({
  name,
  category: 'market',
  summary,
  type,
  qualifier: 'run',
  read,
});

const frameSeconds = (context: CallContext): number =>
  context.runtime.symbol.timeframeSeconds;

const frameLabel = (seconds: number): string => {
  if (seconds % 604_800 === 0) return `${seconds / 604_800}W`;
  if (seconds % 86_400 === 0) return `${seconds / 86_400}D`;
  if (seconds % 3600 === 0) return `${seconds / 3600}H`;
  if (seconds % 60 === 0) return `${seconds / 60}m`;
  return `${seconds}s`;
};

export const marketValues: ValueSpec[] = [
  ...(
    [
      'open',
      'high',
      'low',
      'close',
      'volume',
      'mid',
      'typical',
      'average',
      'weighted',
    ] as const
  ).map((name) => candleSeries(name)),
  candleSeries('time', INT),
  {
    name: 'closeTime',
    category: 'market',
    summary: 'Closing time of the bar, in milliseconds',
    type: INT,
    qualifier: 'bar',
    read: (context) =>
      readSource('time', context) + frameSeconds(context) * 1000,
    history: (context, offset) =>
      readSource('time', context, offset) + frameSeconds(context) * 1000,
  },
  {
    name: 'barIndex',
    category: 'market',
    summary: 'Index of the bar, starting at 0',
    type: INT,
    qualifier: 'bar',
    read: (context) => context.bar,
    history: (context, offset) =>
      context.bar - offset >= 0 ? context.bar - offset : MISSING,
  },
  barFlag('isFirst', 'True on the first bar', (context) => context.bar === 0),
  barFlag('isLast', 'True on the last bar', isLast),
  barFlag(
    'isLive',
    'True on the last bar while it is still forming',
    (context) => isLast(context) && !context.runtime.lastBarConfirmed,
  ),
  fixed(
    'symbol.ticker',
    'Ticker of the chart symbol',
    TEXT,
    (context) => context.runtime.symbol.ticker,
  ),
  fixed(
    'symbol.currency',
    'Quote currency of the chart symbol',
    TEXT,
    (context) => context.runtime.symbol.currency,
  ),
  fixed(
    'symbol.timezone',
    'Timezone of the chart symbol, such as America/New_York',
    TEXT,
    (context) => context.runtime.symbol.timezone,
  ),
  fixed(
    'symbol.tick',
    'Smallest price increment',
    NUMBER,
    (context) => context.runtime.symbol.mintick,
  ),
  fixed('frame.seconds', 'Length of one bar in seconds', INT, frameSeconds),
  fixed(
    'frame.label',
    'Timeframe label such as 15m, 1H or 1D',
    TEXT,
    (context) => frameLabel(frameSeconds(context)),
  ),
  fixed(
    'frame.isIntraday',
    'True when a bar is shorter than a day',
    BOOL,
    (context) => frameSeconds(context) < 86_400,
  ),
];
