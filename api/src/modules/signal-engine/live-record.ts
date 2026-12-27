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
  current: RunningStatus,
  results: readonly number[],
  thresholds: Thresholds,
): RunningStatus => {
  const recent = results.slice(-thresholds.liveWindow);
  const needed =
    current === 'trial' ? thresholds.liveWindow : thresholds.liveMinTrades;
  if (recent.length < needed) return current;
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
