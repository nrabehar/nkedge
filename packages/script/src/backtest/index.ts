import { run, type RunOptions, type RunResult } from '../runtime/run';
import type { Candle } from '../runtime/value';
import type { Analysis } from '../semantic/symbols';
import {
  DEFAULT_STRATEGY,
  type StrategySettings,
} from '../semantic/strategy-settings';
import { createSimulator } from './simulate';
import type { BacktestResult } from './types';

export interface BacktestOptions extends RunOptions {
  strategy?: Partial<StrategySettings>;
}

export interface BacktestRun {
  run: RunResult;
  backtest: BacktestResult;
}

export const backtest = (
  analysis: Analysis,
  candles: readonly Candle[],
  options: BacktestOptions = {},
): BacktestRun => {
  const settings: StrategySettings = {
    ...DEFAULT_STRATEGY,
    ...analysis.script.strategy,
    ...options.strategy,
  };
  const mintick = options.symbol?.mintick ?? 0.01;
  const simulator = createSimulator({ candles, settings, mintick });
  const result = run(analysis, candles, { ...options, account: simulator });
  return { run: result, backtest: { settings, ...simulator.finish() } };
};
