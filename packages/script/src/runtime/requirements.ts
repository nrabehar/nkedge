import type { Analysis } from '../semantic/symbols';
import { compileScript } from './compiler';
import { ScriptRuntimeError } from './compiler-support';
import type { Runtime } from './context';
import { resolveParams } from './params';
import type { Timeframe } from './timeframe';
import { DEFAULT_SYMBOL, type Value } from './value';

export const requiredFrames = (
  analysis: Analysis,
  chartSeconds: number,
  params: Readonly<Record<string, Value>> = {},
): Timeframe[] => {
  const found = new Map<string, Timeframe>();
  const runtime: Runtime = {
    candles: [{ time: 0, open: 0, high: 0, low: 0, close: 0, volume: 0 }],
    symbol: { ...DEFAULT_SYMBOL, timeframeSeconds: 1 },
    params: resolveParams(analysis.params, params),
    lastBarConfirmed: true,
    anchors: {},
    frames: {},
    deriveFrames: true,
    feeds: {},
    wantFeed: () => undefined,
    request: (timeframe) => found.set(timeframe.text, timeframe),
  };
  try {
    compileScript(analysis, runtime, { maxLoopIterations: 1000 }).step(0);
  } catch (thrown) {
    if (!(thrown instanceof ScriptRuntimeError)) throw thrown;
  }
  return [...found.values()]
    .filter((item) => item.months > 0 || item.seconds !== chartSeconds)
    .toSorted((a, b) => a.seconds - b.seconds);
};
