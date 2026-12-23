import { z } from 'zod';

const SIGNUP_POLICIES = ['open', 'invitation', 'closed'] as const;

const authSettingsSchema = z.strictObject({
  signup: z.enum(SIGNUP_POLICIES).default('invitation'),
  browserIdleHours: z
    .number()
    .int()
    .min(1)
    .max(24 * 90)
    .default(72),
  browserMaxDays: z.number().int().min(1).max(365).default(30),
  nativeIdleDays: z.number().int().min(1).max(365).default(30),
  nativeMaxDays: z.number().int().min(1).max(730).default(180),
  accessTokenMinutes: z.number().int().min(1).max(60).default(10),
  recentAuthMinutes: z
    .number()
    .int()
    .min(1)
    .max(24 * 60)
    .default(10),
  invitationDays: z.number().int().min(1).max(90).default(7),
  auditRetentionDays: z.number().int().min(7).max(3650).default(365),
});

export type AuthSettings = z.infer<typeof authSettingsSchema>;

export const authSettingsPatchSchema = authSettingsSchema.partial().strict();
export type AuthSettingsPatch = z.infer<typeof authSettingsPatchSchema>;

export const SETTINGS_KEY = 'auth';

const SETTING_FIELDS = new Map<string, z.ZodType>(
  Object.entries(authSettingsSchema.shape),
);

export const parseSettings = (value: unknown): AuthSettings => {
  const source = typeof value === 'object' && value !== null ? value : {};
  const result = authSettingsSchema.safeParse(source);
  if (result.success) return result.data;
  const cleaned = Object.fromEntries(
    Object.entries(source).filter(
      ([key, item]) =>
        SETTING_FIELDS.get(key)?.safeParse(item).success ?? false,
    ),
  );
  return authSettingsSchema.parse(cleaned);
};
