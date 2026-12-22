import type { Analysis } from '../semantic/symbols';
import { compileScript } from './compiler';
import { ScriptRuntimeError } from './compiler-support';
import type { AccountFeed, FeedRow, Runtime } from './context';
import type { AlertEvent, Output, OrderSignal, TraceEvent } from './outputs';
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
  account?: AccountFeed;
  feeds?: Readonly<Record<string, readonly FeedRow[]>>;
  executions?: Readonly<Record<number, number>>;
  maxLoopIterations?: number;
}

export interface RunResult {
  outputs: Output[];
  alerts: AlertEvent[];
  traces: TraceEvent[];
  orders: OrderSignal[];
  params: Record<string, Value>;
  feeds: string[];
  error: { code: string; message: string; bar: number } | undefined;
}

const DEFAULT_MAX_LOOP_ITERATIONS = 100_000;
const MAX_EXECUTIONS = 10_000;

export const run = (
  analysis: Analysis,
  candles: readonly Candle[],
  options: RunOptions = {},
): RunResult => {
  const params = resolveParams(analysis.params, options.params);
  const wanted = new Set<string>();
  const runtime: Runtime = {
    candles,
    symbol: { ...DEFAULT_SYMBOL, ...options.symbol },
    params,
    lastBarConfirmed: !options.liveLastBar,
    anchors: options.anchors ?? {},
    frames: options.frames ?? {},
    deriveFrames: options.deriveFrames ?? false,
    account: options.account,
    feeds: options.feeds ?? {},
    wantFeed: (url) => {
      wanted.add(url);
    },
  };
  const script = compileScript(analysis, runtime, {
    maxLoopIterations: options.maxLoopIterations ?? DEFAULT_MAX_LOOP_ITERATIONS,
  });
  let error: RunResult['error'];
  const feed = options.account;
  const placed = script.outputs.orders();
  let seen = 0;
  let bar = 0;
  for (; bar < candles.length; bar += 1) {
    try {
      feed?.open(bar);
      const passes = Math.min(
        MAX_EXECUTIONS,
        Math.max(
          1,
          Math.trunc(options.executions?.[candles[bar]?.time ?? 0] ?? 1),
        ),
      );
      for (let pass = 0; pass < passes; pass += 1) {
        script.outputs.mute(pass < passes - 1);
        if (pass === 0) script.step(bar);
        else script.restep(bar);
      }
      script.outputs.mute(false);
      feed?.close(bar, placed.slice(seen));
      seen = placed.length;
    } catch (thrown) {
      script.outputs.mute(false);
      if (!(thrown instanceof ScriptRuntimeError)) throw thrown;
      error = { code: thrown.code, message: thrown.message, bar };
      feed?.close(bar, []);
      break;
    }
  }
  if (feed) {
    for (
      let rest = error ? bar + 1 : candles.length;
      rest < candles.length;
      rest += 1
    ) {
      feed.open(rest);
      feed.close(rest, []);
    }
  }
  return {
    outputs: script.outputs.outputs(),
    alerts: script.outputs.alerts(),
    traces: script.outputs.traces(),
    orders: script.outputs.orders(),
    params,
    feeds: [...wanted],
    error,
  };
};
