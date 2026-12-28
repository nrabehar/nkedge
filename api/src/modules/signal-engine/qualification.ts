import { certaintyOf, requiredCertainty } from './luck';
import type { SignalSettings } from './signal-settings';
import {
  compoundedPercent,
  equityCurve,
  maxDrawdownPercent,
  profitFactor,
  reachesProfitFactor,
  shareQuantile,
  type EquityPoint,
} from './trade-results';

export interface TimedResult {
  time: number;
  percent: number;
  heldMinutes?: number;
}

const CURVE_POINTS = 60;
const LONG_HOLD_SHARE = 0.8;

type QualificationReason =
  | 'too_few_trades'
  | 'low_profit_factor'
  | 'deep_drawdown'
  | 'unstable_folds';

export interface Qualification {
  from: number;
  to: number;
  bars: number;
  trades: number;
  profitFactor: number | null;
  netPercent: number;
  maxDrawdownPercent: number;
  foldPercents: number[];
  profitableFoldShare: number;
  wins: number;
  typicalHoldMinutes: number | null;
  longHoldMinutes: number | null;
  curve: EquityPoint[];
  tests: number;
  certainty: number;
  requiredCertainty: number;
  reasons: QualificationReason[];
}

type Gates = Pick<
  SignalSettings,
  | 'folds'
  | 'minTrades'
  | 'minProfitFactor'
  | 'minProfitableFoldShare'
  | 'maxDrawdownPercent'
  | 'acceptedLuckyPasses'
>;

export const foldIndex = (
  time: number,
  from: number,
  to: number,
  folds: number,
): number => {
  if (to <= from) return 0;
  const position = Math.floor(((time - from) / (to - from)) * folds);
  return Math.min(folds - 1, Math.max(0, position));
};

const foldResults = (
  results: readonly TimedResult[],
  from: number,
  to: number,
  folds: number,
): number[][] => {
  const buckets: number[][] = Array.from({ length: folds }, () => []);
  for (const result of results) {
    buckets[foldIndex(result.time, from, to, folds)]?.push(result.percent);
  }
  return buckets;
};

export const qualify = (
  results: readonly TimedResult[],
  window: { from: number; to: number; bars: number },
  gates: Gates,
  tests: number,
): Qualification => {
  const percents = results.map((result) => result.percent);
  const held = results.flatMap((result) => result.heldMinutes ?? []);
  const factor = profitFactor(percents);
  const drawdown = maxDrawdownPercent(percents);
  const foldPercents = foldResults(
    results,
    window.from,
    window.to,
    gates.folds,
  ).map(compoundedPercent);
  const profitableFoldShare =
    foldPercents.filter((percent) => percent > 0).length / gates.folds;
  const reasons: QualificationReason[] = [];
  if (results.length < gates.minTrades) reasons.push('too_few_trades');
  if (!reachesProfitFactor(factor, gates.minProfitFactor)) {
    reasons.push('low_profit_factor');
  }
  if (drawdown > gates.maxDrawdownPercent) reasons.push('deep_drawdown');
  if (profitableFoldShare < gates.minProfitableFoldShare) {
    reasons.push('unstable_folds');
  }
  return {
    ...window,
    trades: results.length,
    profitFactor: factor,
    netPercent: compoundedPercent(percents),
    maxDrawdownPercent: drawdown,
    foldPercents,
    profitableFoldShare,
    wins: percents.filter((percent) => percent > 0).length,
    typicalHoldMinutes: shareQuantile(held, 0.5),
    longHoldMinutes: shareQuantile(held, LONG_HOLD_SHARE),
    curve: equityCurve(results, CURVE_POINTS),
    tests,
    certainty: certaintyOf(percents),
    requiredCertainty: requiredCertainty(tests, gates.acceptedLuckyPasses),
    reasons,
  };
};

export const isProven = (
  result: Pick<Qualification, 'certainty' | 'requiredCertainty'>,
): boolean => result.certainty >= result.requiredCertainty;
