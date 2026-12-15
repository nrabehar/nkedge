import type { Candle, SymbolInfo, Value } from './value';

export interface Runtime {
  readonly candles: readonly Candle[];
  readonly symbol: SymbolInfo;
  readonly params: Readonly<Record<string, Value>>;
  readonly lastBarConfirmed: boolean;
}

export interface CallContext {
  readonly bar: number;
  readonly runtime: Runtime;
}

export type Impl = (args: readonly Value[], context: CallContext) => Value;
