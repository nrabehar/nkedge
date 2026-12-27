import { certaintyOf, requiredCertainty } from './luck';
import type { SignalSettings } from './signal-settings';
import { profitFactor, reachesProfitFactor } from './trade-results';

type Thresholds = Pick<
  SignalSettings,
  | 'liveWindow'
  | 'acceptedLuckyPasses'
  | 'suspendBelowProfitFactor'
  | 'resumeAboveProfitFactor'
>;

type TrialOutcome = 'continues' | 'proven' | 'lost';

const REVIEW_SHARE = 2;

export const trialOutcome = (
  results: readonly number[],
  trials: number,
  thresholds: Thresholds,
): TrialOutcome => {
  const reviews = Math.floor(results.length / thresholds.liveWindow);
  if (reviews === 0) return 'continues';
  const judged = results.slice(0, reviews * thresholds.liveWindow);
  const factor = profitFactor(judged);
  if (!reachesProfitFactor(factor, thresholds.suspendBelowProfitFactor)) {
    return 'lost';
  }
  const required = requiredCertainty(
    Math.max(1, trials) * REVIEW_SHARE ** reviews,
    thresholds.acceptedLuckyPasses,
  );
  return reachesProfitFactor(factor, thresholds.resumeAboveProfitFactor) &&
    certaintyOf(judged) >= required
    ? 'proven'
    : 'continues';
};
