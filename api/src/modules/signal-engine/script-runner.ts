import {
  backtest,
  type Analysis,
  type Candle,
  type Value,
} from '@nkedge/script';

import { readReplay, type Replay } from './replay';
import { signalStrategy } from './strategy-terms';

export interface RunTerms {
  analysis: Analysis;
  params: Readonly<Record<string, Value>>;
  ticker: string;
  stepMs: number;
  mintick: number;
  costPercent: number;
}

export type RunOutcome =
  | { ok: true; replay: Replay }
  | { ok: false; reason: string; detail: string };

export const runStrategy = (
  terms: RunTerms,
  candles: readonly Candle[],
): RunOutcome => {
  const { run, backtest: result } = backtest(terms.analysis, candles, {
    params: terms.params,
    symbol: {
      ticker: terms.ticker,
      mintick: terms.mintick,
      timeframeSeconds: terms.stepMs / 1000,
      timezone: 'UTC',
    },
    deriveFrames: true,
    strategy: signalStrategy(terms.analysis.script.strategy, terms.costPercent),
  });
  if (run.feeds.length > 0) {
    return {
      ok: false,
      reason: 'feeds_not_supported',
      detail: run.feeds.join(', '),
    };
  }
  if (run.error) {
    return { ok: false, reason: 'script_error', detail: run.error.message };
  }
  return { ok: true, replay: readReplay(result, candles, terms.stepMs) };
};
