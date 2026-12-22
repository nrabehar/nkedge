import type { Analysis } from '../semantic/symbols';
import { compileScript } from './compiler';
import { ScriptRuntimeError } from './compiler-support';
import type { Runtime } from './context';
import type { AlertEvent, Output, OrderSignal } from './outputs';
import { resolveParams } from './params';
import {
  DEFAULT_SYMBOL,
  type Candle,
  type SymbolInfo,
  type Value,
} from './value';

export interface RunOptions {
  params?: Readonly<Record<string, Value>>;
  symbol?: Partial<SymbolInfo>;
  anchors?: Readonly<Record<string, readonly [number, number]>>;
  frames?: Readonly<Record<number, readonly Candle[]>>;
  deriveFrames?: boolean;
  liveLastBar?: boolean;
  maxLoopIterations?: number;
}

export interface RunResult {
  outputs: Output[];
  alerts: AlertEvent[];
  orders: OrderSignal[];
  params: Record<string, Value>;
  error: { code: string; message: string; bar: number } | undefined;
}

const DEFAULT_MAX_LOOP_ITERATIONS = 100_000;

export const run = (
  analysis: Analysis,
  candles: readonly Candle[],
  options: RunOptions = {},
): RunResult => {
  const params = resolveParams(analysis.params, options.params);
  const runtime: Runtime = {
    candles,
    symbol: { ...DEFAULT_SYMBOL, ...options.symbol },
    params,
    lastBarConfirmed: !options.liveLastBar,
    anchors: options.anchors ?? {},
    frames: options.frames ?? {},
    deriveFrames: options.deriveFrames ?? false,
  };
  const script = compileScript(analysis, runtime, {
    maxLoopIterations: options.maxLoopIterations ?? DEFAULT_MAX_LOOP_ITERATIONS,
  });
  let error: RunResult['error'];
  for (let bar = 0; bar < candles.length; bar += 1) {
    try {
      script.step(bar);
    } catch (thrown) {
      if (!(thrown instanceof ScriptRuntimeError)) throw thrown;
      error = { code: thrown.code, message: thrown.message, bar };
      break;
    }
  }
  return {
    outputs: script.outputs.outputs(),
    alerts: script.outputs.alerts(),
    orders: script.outputs.orders(),
    params,
    error,
  };
};
