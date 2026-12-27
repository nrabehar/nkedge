import { z } from 'zod';

const fields = {
  backupsEnabled: z.boolean(),
  backupEveryHours: z.int().min(1).max(720),
  backupsKept: z.int().min(1).max(365),
  backupMarketHistory: z.boolean(),
  diskWarningPercent: z.int().min(50).max(99),
  silentAfterSeconds: z.int().min(45).max(3600),
};

const storedSchema = z.object(fields);

export type OperationsSettings = z.infer<typeof storedSchema>;

export const operationsSettingsPatchSchema = z.strictObject(fields).partial();

export type OperationsSettingsPatch = z.infer<
  typeof operationsSettingsPatchSchema
>;

export const DEFAULT_OPERATIONS_SETTINGS: OperationsSettings = {
  backupsEnabled: true,
  backupEveryHours: 24,
  backupsKept: 7,
  backupMarketHistory: true,
  diskWarningPercent: 85,
  silentAfterSeconds: 90,
};

export const mergeOperationsSettings = (
  current: OperationsSettings,
  patch: unknown,
): OperationsSettings | undefined => {
  const changes = typeof patch === 'object' && patch !== null ? patch : {};
  const merged = storedSchema.safeParse({ ...current, ...changes });
  return merged.success ? merged.data : undefined;
};

export const readOperationsSettings = (stored: unknown): OperationsSettings =>
  mergeOperationsSettings(DEFAULT_OPERATIONS_SETTINGS, stored) ??
  DEFAULT_OPERATIONS_SETTINGS;
