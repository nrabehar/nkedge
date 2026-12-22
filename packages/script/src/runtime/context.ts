import type { Timeframe } from './timeframe';
import type { Candle, SymbolInfo, Value } from './value';

export interface Runtime {
  readonly candles: readonly Candle[];
  readonly symbol: SymbolInfo;
  readonly params: Readonly<Record<string, Value>>;
  readonly lastBarConfirmed: boolean;
  readonly anchors: Readonly<Record<string, readonly [number, number]>>;
  readonly frames: Readonly<Record<number, readonly Candle[]>>;
  readonly deriveFrames?: boolean;
  readonly request?: (timeframe: Timeframe) => void;
}

export interface CallContext {
  readonly bar: number;
  readonly runtime: Runtime;
}

export type Impl = (args: readonly Value[], context: CallContext) => Value;
