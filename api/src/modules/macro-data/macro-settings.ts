import { z } from 'zod';

const fields = {
  lookbackDays: z.int().min(1).max(30),
  lookaheadDays: z.int().min(1).max(60),
  backfillChunksPerRun: z.int().min(1).max(50),
  backfillPauseSeconds: z.int().min(1).max(3600),
  burstImportance: z.int().min(1).max(3),
  burstBeforeSeconds: z.int().min(0).max(3600),
  burstAfterSeconds: z.int().min(10).max(86_400),
  burstEverySeconds: z.int().min(1).max(300),
  seriesOverlapDays: z.int().min(1).max(365),
  maxBackoffMinutes: z.int().min(1).max(1440),
  eventsRetentionDays: z.int().min(400).max(36_500).nullable(),
  observationsRetentionDays: z.int().min(400).max(36_500).nullable(),
  documentsRetentionDays: z.int().min(90).max(36_500).nullable(),
  documentBodyDays: z.int().min(7).max(3650),
  aiCallsRetentionDays: z.int().min(7).max(3650),
};

const storedSchema = z.object({
  ...fields,
  installedDefaults: z.array(z.string().max(200)).max(500).default([]),
  installedPresets: z.array(z.string().max(300)).max(5000).default([]),
});

export type MacroSettings = z.infer<typeof storedSchema>;

export const macroSettingsPatchSchema = z.strictObject(fields).partial();

export type MacroSettingsPatch = z.infer<typeof macroSettingsPatchSchema>;

const DEFAULT_MACRO_SETTINGS: MacroSettings = {
  lookbackDays: 3,
  lookaheadDays: 14,
  backfillChunksPerRun: 3,
  backfillPauseSeconds: 5,
  burstImportance: 3,
  burstBeforeSeconds: 30,
  burstAfterSeconds: 900,
  burstEverySeconds: 5,
  seriesOverlapDays: 10,
  maxBackoffMinutes: 60,
  eventsRetentionDays: null,
  observationsRetentionDays: null,
  documentsRetentionDays: null,
  documentBodyDays: 180,
  aiCallsRetentionDays: 90,
  installedDefaults: [],
  installedPresets: [],
};

export const mergeMacroSettings = (
  current: MacroSettings,
  patch: MacroSettingsPatch,
): MacroSettings | string => {
  const merged = storedSchema.safeParse({ ...current, ...patch });
  return merged.success ? merged.data : 'invalid_macro_settings';
};

export const readMacroSettings = (stored: unknown): MacroSettings => {
  const values = typeof stored === 'object' && stored !== null ? stored : {};
  const merged = mergeMacroSettings(DEFAULT_MACRO_SETTINGS, values);
  return typeof merged === 'string' ? DEFAULT_MACRO_SETTINGS : merged;
};
