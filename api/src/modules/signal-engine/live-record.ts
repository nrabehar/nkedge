import type { SignalSettings } from './signal-settings';
import type { RunningStatus } from './signal-states';
import { profitFactor, reachesProfitFactor } from './trade-results';

type Thresholds = Pick<
  SignalSettings,
  | 'liveWindow'
  | 'liveMinTrades'
  | 'suspendBelowProfitFactor'
  | 'resumeAboveProfitFactor'
>;

export const nextLiveStatus = (
  current: Exclude<RunningStatus, 'trial'>,
  results: readonly number[],
  thresholds: Thresholds,
): Exclude<RunningStatus, 'trial'> => {
  const recent = results.slice(-thresholds.liveWindow);
  if (recent.length < thresholds.liveMinTrades) return current;
  const factor = profitFactor(recent);
  if (current === 'live') {
    return reachesProfitFactor(factor, thresholds.suspendBelowProfitFactor)
      ? 'live'
      : 'suspended';
  }
  return reachesProfitFactor(factor, thresholds.resumeAboveProfitFactor)
    ? 'live'
    : current;
};
