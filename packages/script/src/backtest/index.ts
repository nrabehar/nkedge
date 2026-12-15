import { run, type RunOptions, type RunResult } from '../runtime/run';
import type { Candle } from '../runtime/value';
import type { Analysis } from '../semantic/symbols';
import {
  DEFAULT_STRATEGY,
  type StrategySettings,
} from '../semantic/strategy-settings';
import { simulate } from './simulate';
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
  const result = run(analysis, candles, options);
  const settings: StrategySettings = {
    ...DEFAULT_STRATEGY,
    ...analysis.script.strategy,
    ...options.strategy,
  };
  const mintick = options.symbol?.mintick ?? 0.01;
  const simulated = simulate({
    candles,
    orders: result.orders,
    settings,
    mintick,
  });
  return { run: result, backtest: { settings, ...simulated } };
};
