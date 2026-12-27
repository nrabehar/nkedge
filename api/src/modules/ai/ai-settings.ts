import { z } from 'zod';

export const AI_PURPOSES = ['central_bank_tone'] as const;
type AiPurpose = (typeof AI_PURPOSES)[number];

const MAX_VOTERS = 10;

const purposeSchema = z.strictObject({
  voters: z.int().min(1).max(MAX_VOTERS),
  providerIds: z.array(z.uuid()).max(100),
});
export type AiPurposeSettings = z.infer<typeof purposeSchema>;

const fields = {
  purposes: z.partialRecord(z.enum(AI_PURPOSES), purposeSchema),
  requestTimeoutSeconds: z.int().min(5).max(300),
  rateLimitPauseSeconds: z.int().min(1).max(86_400),
  outagePauseSeconds: z.int().min(0).max(86_400),
  refusedKeyPauseMinutes: z.int().min(1).max(10_080),
  parallelCalls: z.int().min(1).max(50),
  maxParallelCalls: z.int().min(1).max(50),
  raceMinSeconds: z.number().min(0.5).max(120),
  raceMaxSeconds: z.number().min(0.5).max(300),
  spareQuotaPercent: z.int().min(0).max(100),
};

const storedSchema = z
  .object(fields)
  .refine((value) => value.raceMinSeconds <= value.raceMaxSeconds)
  .refine((value) => value.parallelCalls <= value.maxParallelCalls);
export type AiSettings = z.infer<typeof storedSchema>;

export const aiSettingsPatchSchema = z.strictObject(fields).partial();
export type AiSettingsPatch = z.infer<typeof aiSettingsPatchSchema>;

export const DEFAULT_AI_SETTINGS: AiSettings = {
  purposes: { central_bank_tone: { voters: 3, providerIds: [] } },
  requestTimeoutSeconds: 60,
  rateLimitPauseSeconds: 60,
  outagePauseSeconds: 30,
  refusedKeyPauseMinutes: 60,
  parallelCalls: 4,
  maxParallelCalls: 6,
  raceMinSeconds: 1.5,
  raceMaxSeconds: 20,
  spareQuotaPercent: 25,
};

export const mergeAiSettings = (
  current: AiSettings,
  patch: AiSettingsPatch,
): AiSettings | undefined =>
  storedSchema.safeParse({
    ...current,
    ...patch,
    purposes: { ...current.purposes, ...patch.purposes },
  }).data;

export const readAiSettings = (stored: unknown): AiSettings => {
  const patch = aiSettingsPatchSchema.safeParse(stored ?? {}).data ?? {};
  return mergeAiSettings(DEFAULT_AI_SETTINGS, patch) ?? DEFAULT_AI_SETTINGS;
};

const isPurpose = (value: string): value is AiPurpose =>
  AI_PURPOSES.some((purpose) => purpose === value);

const ONE_MODEL: AiPurposeSettings = { voters: 1, providerIds: [] };

export const purposeSettings = (
  settings: AiSettings,
  purpose: string,
): AiPurposeSettings =>
  (isPurpose(purpose) ? settings.purposes[purpose] : undefined) ?? ONE_MODEL;

export const withoutProvider = (
  settings: AiSettings,
  id: string,
): AiSettings['purposes'] =>
  Object.fromEntries(
    AI_PURPOSES.map((purpose) => {
      const own = purposeSettings(settings, purpose);
      return [
        purpose,
        { ...own, providerIds: own.providerIds.filter((item) => item !== id) },
      ];
    }),
  );
