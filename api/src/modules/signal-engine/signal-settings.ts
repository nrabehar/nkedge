import { z } from 'zod';

const fields = {
  minHistoryBars: z.int().min(200).max(1_000_000),
  maxQualificationBars: z.int().min(500).max(1_000_000),
  maxReplayBars: z.int().min(200).max(200_000),
  folds: z.int().min(2).max(20),
  minTrades: z.int().min(1).max(100_000),
  minProfitFactor: z.number().min(1).max(100),
  minProfitableFoldShare: z.number().min(0).max(1),
  maxDrawdownPercent: z.number().min(0.1).max(100),
  acceptedLuckyPasses: z.number().min(0.01).max(1000),
  requalifyAfterBars: z.int().min(1).max(1_000_000),
  liveWindow: z.int().min(5).max(10_000),
  liveMinTrades: z.int().min(5).max(10_000),
  suspendBelowProfitFactor: z.number().min(0).max(100),
  resumeAboveProfitFactor: z.number().min(0).max(100),
};

const storedSchema = z.object(fields);

export type SignalSettings = z.infer<typeof storedSchema>;

export const signalSettingsPatchSchema = z.strictObject(fields).partial();

export type SignalSettingsPatch = z.infer<typeof signalSettingsPatchSchema>;

export const DEFAULT_SIGNAL_SETTINGS: SignalSettings = {
  minHistoryBars: 1000,
  maxQualificationBars: 20_000,
  maxReplayBars: 5000,
  folds: 4,
  minTrades: 30,
  minProfitFactor: 1.3,
  minProfitableFoldShare: 0.75,
  maxDrawdownPercent: 20,
  acceptedLuckyPasses: 0.1,
  requalifyAfterBars: 500,
  liveWindow: 30,
  liveMinTrades: 20,
  suspendBelowProfitFactor: 1,
  resumeAboveProfitFactor: 1.3,
};

const settingsProblem = (settings: SignalSettings): string | undefined => {
  if (settings.resumeAboveProfitFactor < settings.suspendBelowProfitFactor) {
    return 'resume_below_suspend';
  }
  if (settings.liveMinTrades > settings.liveWindow) {
    return 'live_min_trades_above_window';
  }
  if (settings.minHistoryBars > settings.maxQualificationBars) {
    return 'min_history_above_max_qualification';
  }
  if (settings.maxReplayBars > settings.maxQualificationBars) {
    return 'replay_above_qualification';
  }
  return undefined;
};

export const mergeSignalSettings = (
  current: SignalSettings,
  patch: SignalSettingsPatch,
): SignalSettings | string => {
  const merged = storedSchema.safeParse({ ...current, ...patch });
  if (!merged.success) return 'invalid_signal_settings';
  return settingsProblem(merged.data) ?? merged.data;
};

export const readSignalSettings = (stored: unknown): SignalSettings => {
  const values = typeof stored === 'object' && stored !== null ? stored : {};
  const merged = mergeSignalSettings(DEFAULT_SIGNAL_SETTINGS, values);
  return typeof merged === 'string' ? DEFAULT_SIGNAL_SETTINGS : merged;
};
