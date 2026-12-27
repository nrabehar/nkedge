import { z } from 'zod';

import { resolutionSeconds } from '#/market-data';

const frameSchema = z.strictObject({
  resolution: z
    .string()
    .max(8)
    .refine((code) => (resolutionSeconds(code) ?? 0) >= 60),
  weight: z.number().min(0.1).max(10),
});

const weight = z.number().min(0).max(5);

const fields = {
  frames: z.array(frameSchema).min(1).max(6),
  weights: z.strictObject({
    trend: weight,
    momentum: weight,
    structure: weight,
    stretch: weight,
  }),
  minBias: z.number().min(0).max(1),
  leanAt: z.number().min(0.05).max(0.9),
  strongAt: z.number().min(0.1).max(1),
  horizonBars: z.int().min(1).max(500),
  testDays: z.int().min(60).max(1095),
  retestHours: z.int().min(1).max(168),
  minCases: z.int().min(30).max(100_000),
  minTStat: z.number().min(0).max(10),
  periods: z.int().min(2).max(12),
  minGoodPeriods: z.int().min(1).max(12),
  search: z.strictObject({
    enabled: z.boolean(),
    days: z.int().min(180).max(1095),
    unseenPercent: z.int().min(15).max(50),
    everyHours: z.int().min(6).max(720),
    minUnseenCases: z.int().min(20).max(10_000),
  }),
};

const storedSchema = z
  .object(fields)
  .refine((value) => value.leanAt < value.strongAt)
  .refine((value) => value.minGoodPeriods <= value.periods)
  .refine((value) => Object.values(value.weights).some((item) => item > 0))
  .refine(
    (value) =>
      new Set(value.frames.map((frame) => frame.resolution)).size ===
      value.frames.length,
  );
export type AnalysisSettings = z.infer<typeof storedSchema>;

export const analysisSettingsPatchSchema = z.strictObject(fields).partial();
export type AnalysisSettingsPatch = z.infer<typeof analysisSettingsPatchSchema>;

export const DEFAULT_ANALYSIS_SETTINGS: AnalysisSettings = {
  frames: [
    { resolution: 'M15', weight: 1 },
    { resolution: 'H1', weight: 1.5 },
    { resolution: 'H4', weight: 1.5 },
    { resolution: 'D1', weight: 1 },
  ],
  weights: { trend: 1, momentum: 0.7, structure: 1, stretch: 0.3 },
  minBias: 0.2,
  leanAt: 0.25,
  strongAt: 0.55,
  horizonBars: 16,
  testDays: 365,
  retestHours: 12,
  minCases: 100,
  minTStat: 2,
  periods: 5,
  minGoodPeriods: 4,
  search: {
    enabled: true,
    days: 730,
    unseenPercent: 30,
    everyHours: 24,
    minUnseenCases: 40,
  },
};

export const mergeAnalysisSettings = (
  current: AnalysisSettings,
  patch: AnalysisSettingsPatch,
): AnalysisSettings | undefined =>
  storedSchema.safeParse({ ...current, ...patch }).data;

export const readAnalysisSettings = (stored: unknown): AnalysisSettings => {
  const patch = analysisSettingsPatchSchema.safeParse(stored ?? {}).data ?? {};
  return (
    mergeAnalysisSettings(DEFAULT_ANALYSIS_SETTINGS, patch) ??
    DEFAULT_ANALYSIS_SETTINGS
  );
};

const byLength = (a: { resolution: string }, b: { resolution: string }) =>
  (resolutionSeconds(a.resolution) ?? 0) -
  (resolutionSeconds(b.resolution) ?? 0);

export const orderedFrames = (settings: AnalysisSettings) =>
  settings.frames.toSorted(byLength);
