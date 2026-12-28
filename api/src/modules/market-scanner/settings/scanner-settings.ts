import { z } from 'zod';

const fields = {
  refreshSeconds: z.int().min(30).max(3600),
  lateMinutes: z.int().min(5).max(1440),
  profileHours: z.int().min(6).max(168),
  usualDays: z.int().min(20).max(250),
  calmPercent: z.int().min(1).max(49),
  livelyPercent: z.int().min(51).max(99),
  nearPercent: z.int().min(1).max(40),
  hoursDays: z.int().min(60).max(730),
  correlationDays: z.int().min(20).max(365),
  minStrengthCurrencies: z.int().min(3).max(20),
  reactionDays: z.int().min(180).max(2555),
  reactionMinutes: z.int().min(15).max(1440),
  reactionMinCases: z.int().min(5).max(100),
  releaseImportance: z.int().min(1).max(3),
};

const storedSchema = z.object(fields);
export type ScannerSettings = z.infer<typeof storedSchema>;

export const scannerSettingsPatchSchema = z.strictObject(fields).partial();
export type ScannerSettingsPatch = z.infer<typeof scannerSettingsPatchSchema>;

export const DEFAULT_SCANNER_SETTINGS: ScannerSettings = {
  refreshSeconds: 60,
  lateMinutes: 45,
  profileHours: 24,
  usualDays: 60,
  calmPercent: 15,
  livelyPercent: 85,
  nearPercent: 10,
  hoursDays: 365,
  correlationDays: 90,
  minStrengthCurrencies: 5,
  reactionDays: 1095,
  reactionMinutes: 60,
  reactionMinCases: 12,
  releaseImportance: 3,
};

export const mergeScannerSettings = (
  current: ScannerSettings,
  patch: ScannerSettingsPatch,
): ScannerSettings | undefined =>
  storedSchema.safeParse({ ...current, ...patch }).data;

export const readScannerSettings = (stored: unknown): ScannerSettings => {
  const patch = scannerSettingsPatchSchema.safeParse(stored ?? {}).data ?? {};
  return (
    mergeScannerSettings(DEFAULT_SCANNER_SETTINGS, patch) ??
    DEFAULT_SCANNER_SETTINGS
  );
};

export const profileRules = (settings: ScannerSettings): string =>
  [
    settings.hoursDays,
    settings.correlationDays,
    settings.reactionDays,
    settings.reactionMinutes,
  ].join('/');
