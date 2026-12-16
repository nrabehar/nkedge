import type { Analysis } from '../semantic/symbols';
import { backtest } from '../backtest';
import type { BacktestResult } from '../backtest/types';
import type { Candle, Value } from '../runtime/value';
import type { Market, Params } from './wire';
import { RequestError } from './wire';
import type { StrategySettings } from '../semantic/strategy-settings';

const MAX_COMBINATIONS = 10_000;

interface Metric {
  read: (result: BacktestResult) => number | undefined;
  minimize: boolean;
}

const METRICS: Readonly<Record<string, Metric>> = {
  netProfit: { read: (r) => r.metrics.all.netProfit, minimize: false },
  totalReturn: { read: (r) => r.metrics.risk.totalReturn, minimize: false },
  profitFactor: { read: (r) => r.metrics.all.profitFactor, minimize: false },
  percentProfitable: {
    read: (r) => r.metrics.all.percentProfitable,
    minimize: false,
  },
  averageTrade: { read: (r) => r.metrics.all.averageTrade, minimize: false },
  trades: { read: (r) => r.metrics.all.trades, minimize: false },
  sharpe: { read: (r) => r.metrics.risk.sharpe, minimize: false },
  sortino: { read: (r) => r.metrics.risk.sortino, minimize: false },
  maxDrawdownPercent: {
    read: (r) => r.metrics.risk.maxDrawdownPercent,
    minimize: true,
  },
};

const METRIC_NAMES = Object.keys(METRICS);

interface Summary {
  trades: number;
  netProfit: number;
  totalReturn: number;
  profitFactor: number;
  percentProfitable: number;
  maxDrawdownPercent: number;
  sharpe: number | undefined;
}

interface Candidate {
  params: Params;
  score: number | null;
  training: Summary;
  validation: Summary | undefined;
}

export interface Optimization {
  metric: string;
  combinations: number;
  trainingBars: number;
  validationBars: number;
  results: Candidate[];
}

const summarize = (result: BacktestResult): Summary => ({
  trades: result.metrics.all.trades,
  netProfit: result.metrics.all.netProfit,
  totalReturn: result.metrics.risk.totalReturn,
  profitFactor: result.metrics.all.profitFactor,
  percentProfitable: result.metrics.all.percentProfitable,
  maxDrawdownPercent: result.metrics.risk.maxDrawdownPercent,
  sharpe: result.metrics.risk.sharpe,
});

const combinations = (grid: Readonly<Record<string, Value[]>>): Params[] => {
  const names = Object.keys(grid);
  const total = names.reduce(
    (product, name) => product * (grid[name]?.length ?? 1),
    1,
  );
  if (total > MAX_COMBINATIONS) {
    throw new RequestError(
      'too-many-combinations',
      `The grid has ${total} combinations, the limit is ${MAX_COMBINATIONS}`,
    );
  }
  let rows: Params[] = [{}];
  for (const name of names) {
    rows = rows.flatMap((row) =>
      (grid[name] ?? []).map((value) => ({ ...row, [name]: value })),
    );
  }
  return rows;
};

const better = (
  metric: Metric,
  a: number | undefined,
  b: number | undefined,
): number => {
  const left = a !== undefined && Number.isFinite(a) ? a : undefined;
  const right = b !== undefined && Number.isFinite(b) ? b : undefined;
  if (left === undefined && right === undefined) return 0;
  if (left === undefined) return 1;
  if (right === undefined) return -1;
  return metric.minimize ? left - right : right - left;
};

export const optimize = (
  analysis: Analysis,
  market: Market,
  strategy: Partial<StrategySettings>,
  grid: Readonly<Record<string, Value[]>>,
  metricName: string,
  top: number,
  validation: number,
): Optimization => {
  const metric = METRICS[metricName];
  if (!metric) {
    throw new RequestError(
      'unknown-metric',
      `Unknown metric '${metricName}'. Choose one of ${METRIC_NAMES.join(', ')}`,
    );
  }
  if (validation < 0 || validation >= 1) {
    throw new RequestError('bad-request', 'validation must be in [0, 1)');
  }
  const cut = Math.floor(market.candles.length * (1 - validation));
  const training: Candle[] = market.candles.slice(0, cut);
  const held: Candle[] = market.candles.slice(cut);
  const rows = combinations(grid);
  const evaluate = (candles: Candle[], params: Params): BacktestResult =>
    backtest(analysis, candles, {
      params: { ...market.params, ...params },
      symbol: market.symbol,
      frames: market.frames,
      strategy,
    }).backtest;
  const scored = rows.map((params) => {
    const result = evaluate(training, params);
    return { params, result, value: metric.read(result) };
  });
  const ranked = scored.toSorted((a, b) => better(metric, a.value, b.value));
  const results = ranked.slice(0, Math.max(1, top)).map((item): Candidate => ({
    params: item.params,
    score: item.value ?? null,
    training: summarize(item.result),
    validation:
      validation > 0 && held.length > 0
        ? summarize(evaluate(held, item.params))
        : undefined,
  }));
  return {
    metric: metricName,
    combinations: rows.length,
    trainingBars: training.length,
    validationBars: held.length,
    results,
  };
};
