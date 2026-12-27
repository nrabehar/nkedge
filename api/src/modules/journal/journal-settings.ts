import { z } from 'zod';

export const FOLLOW_MODES = ['close', 'ask', 'off'] as const;

const fields = {
  riskPercent: z.number().min(0.01).max(100),
  maxRiskPercent: z.number().min(0.01).max(100),
  maxDailyLossPercent: z.number().min(0.1).max(100),
  maxOpenRiskPercent: z.number().min(0.1).max(100),
  maxSameBet: z.int().min(1).max(50),
  sameBetAt: z.number().min(0.1).max(1),
  sameBetDays: z.int().min(20).max(500),
  minTrades: z.int().min(5).max(1000),
  newsHours: z.int().min(1).max(168),
  newsImportance: z.int().min(1).max(3),
  economyAt: z.number().min(0.01).max(1),
  followMode: z.enum(FOLLOW_MODES),
};

const storedSchema = z.object(fields);

export type JournalSettings = z.infer<typeof storedSchema>;

export const journalSettingsPatchSchema = z.strictObject(fields).partial();
export type JournalSettingsPatch = z.infer<typeof journalSettingsPatchSchema>;

export const DEFAULT_JOURNAL_SETTINGS: JournalSettings = {
  riskPercent: 1,
  maxRiskPercent: 2,
  maxDailyLossPercent: 3,
  maxOpenRiskPercent: 5,
  maxSameBet: 2,
  sameBetAt: 0.7,
  sameBetDays: 60,
  minTrades: 30,
  newsHours: 24,
  newsImportance: 3,
  economyAt: 0.2,
  followMode: 'close',
};

export const mergeJournalSettings = (
  current: JournalSettings,
  patch: JournalSettingsPatch,
): JournalSettings | string => {
  const merged = storedSchema.safeParse({ ...current, ...patch });
  if (!merged.success) return 'invalid_journal_settings';
  return merged.data.riskPercent > merged.data.maxRiskPercent
    ? 'risk_above_maximum'
    : merged.data;
};

export const readJournalSettings = (stored: unknown): JournalSettings => {
  const values = typeof stored === 'object' && stored !== null ? stored : {};
  const merged = mergeJournalSettings(DEFAULT_JOURNAL_SETTINGS, values);
  return typeof merged === 'string' ? DEFAULT_JOURNAL_SETTINGS : merged;
};
