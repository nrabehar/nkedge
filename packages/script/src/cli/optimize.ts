import {
  optimize as search,
  OptimizeError,
  type Optimization,
} from '../backtest/optimize';
import type { Value } from '../runtime/value';
import type { StrategySettings } from '../semantic/strategy-settings';
import type { Analysis } from '../semantic/symbols';
import { RequestError, type Market } from './wire';

export const optimize = (
  analysis: Analysis,
  market: Market,
  strategy: Partial<StrategySettings>,
  grid: Readonly<Record<string, Value[]>>,
  metricName: string,
  top: number,
  validation: number,
): Optimization => {
  try {
    return search(
      analysis,
      market,
      strategy,
      grid,
      metricName,
      top,
      validation,
    );
  } catch (thrown) {
    if (thrown instanceof OptimizeError) {
      throw new RequestError(thrown.code, thrown.message);
    }
    throw thrown;
  }
};
