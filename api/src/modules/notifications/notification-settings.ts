import { z } from 'zod';

const host = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9.:-]+$/)
  .max(253);

const fields = {
  maxAlertsPerPerson: z.int().min(1).max(10_000),
  maxChannelsPerPerson: z.int().min(1).max(200),
  keepNotificationsDays: z.int().min(1).max(3650),
  pauseAfterFires: z.int().min(2).max(1000),
  pauseWindowMinutes: z.int().min(1).max(1440),
  sendAttempts: z.int().min(1).max(12),
  firstRetrySeconds: z.int().min(1).max(3600),
  sendTimeoutSeconds: z.int().min(2).max(60),
  tooLateMinutes: z.int().min(1).max(10_080),
  pauseChannelAfterFailures: z.int().min(1).max(1000),
  testsPerHour: z.int().min(1).max(1000),
  scriptBars: z.int().min(50).max(5000),
  scriptEverySeconds: z.int().min(2).max(3600),
  scriptTimeoutSeconds: z.int().min(1).max(60),
  internalHosts: z.array(host).max(50),
};

const storedSchema = z.object(fields);
export type NotificationSettings = z.infer<typeof storedSchema>;

export const notificationSettingsPatchSchema = z.strictObject(fields).partial();
export type NotificationSettingsPatch = z.infer<
  typeof notificationSettingsPatchSchema
>;

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  maxAlertsPerPerson: 200,
  maxChannelsPerPerson: 20,
  keepNotificationsDays: 90,
  pauseAfterFires: 15,
  pauseWindowMinutes: 3,
  sendAttempts: 6,
  firstRetrySeconds: 5,
  sendTimeoutSeconds: 15,
  tooLateMinutes: 60,
  pauseChannelAfterFailures: 10,
  testsPerHour: 30,
  scriptBars: 1000,
  scriptEverySeconds: 15,
  scriptTimeoutSeconds: 5,
  internalHosts: [],
};

export const readNotificationSettings = (
  stored: unknown,
): NotificationSettings => {
  const values = typeof stored === 'object' && stored !== null ? stored : {};
  const merged = storedSchema.safeParse({
    ...DEFAULT_NOTIFICATION_SETTINGS,
    ...values,
  });
  return merged.success ? merged.data : DEFAULT_NOTIFICATION_SETTINGS;
};
