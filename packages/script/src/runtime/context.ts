import type { OrderSignal } from './outputs';
import type { Timeframe } from './timeframe';
import type { Candle, SymbolInfo, Value } from './value';

export interface AccountView {
  size: number;
  side: 'long' | 'short' | 'flat';
  price: number;
  profit: number;
  bars: number;
  count: number;
  equity: number;
  cash: number;
  netProfit: number;
  trades: number;
  wins: number;
  losses: number;
  lastProfit: number;
  drawdown: number;
}

export interface AccountFeed {
  open: (bar: number) => void;
  close: (bar: number, signals: readonly OrderSignal[]) => void;
  view: (bar: number) => AccountView;
}

export interface FeedRow {
  time: number;
  values: Readonly<Record<string, number>>;
}

export interface Runtime {
  readonly candles: readonly Candle[];
  readonly symbol: SymbolInfo;
  readonly params: Readonly<Record<string, Value>>;
  readonly lastBarConfirmed: boolean;
  readonly anchors: Readonly<Record<string, readonly [number, number]>>;
  readonly frames: Readonly<Record<number, readonly Candle[]>>;
  readonly deriveFrames?: boolean;
  readonly account?: AccountFeed;
  readonly feeds: Readonly<Record<string, readonly FeedRow[]>>;
  readonly wantFeed: (url: string) => void;
  readonly request?: (timeframe: Timeframe) => void;
}

export interface CallContext {
  readonly bar: number;
  readonly runtime: Runtime;
}

export type Impl = (args: readonly Value[], context: CallContext) => Value;
