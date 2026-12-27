import { z } from 'zod';

import {
  NOTIFICATION_TYPES,
  type NotificationType,
} from './notification-types';
import {
  isTimeZone,
  localMinutes,
  minutesOf,
  nextLocalTime,
} from './zone-clock';

export const APP_POPUP = 'app';
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const channelRef = z.union([z.literal(APP_POPUP), z.uuid()]);

const quietSchema = z
  .object({
    enabled: z.boolean(),
    from: clock,
    to: clock,
    timezone: z.string().refine(isTimeZone, { message: 'unknown time zone' }),
    after: z.enum(['summary', 'nothing']),
  })
  .refine((quiet) => quiet.from !== quiet.to, {
    message: 'quiet hours need two different times',
  });

const mutedSchema = z.partialRecord(
  z.enum(NOTIFICATION_TYPES),
  z.array(channelRef).max(200),
);

const storedSchema = z.object({
  muted: mutedSchema,
  quiet: quietSchema,
  sound: z.boolean(),
  seeded: z.boolean(),
});

export type Preferences = z.infer<typeof storedSchema>;
export type QuietHours = Preferences['quiet'];

export const preferencesPatchSchema = z
  .strictObject({
    muted: mutedSchema,
    quiet: quietSchema,
    sound: z.boolean(),
  })
  .partial();
export type PreferencesPatch = z.infer<typeof preferencesPatchSchema>;

export const DEFAULT_PREFERENCES: Preferences = {
  muted: {},
  quiet: {
    enabled: false,
    from: '22:00',
    to: '07:00',
    timezone: 'UTC',
    after: 'summary',
  },
  sound: true,
  seeded: false,
};

export const readPreferences = (stored: unknown): Preferences => {
  const values = typeof stored === 'object' && stored !== null ? stored : {};
  const merged = storedSchema.safeParse({ ...DEFAULT_PREFERENCES, ...values });
  return merged.success ? merged.data : DEFAULT_PREFERENCES;
};

export const wants = (
  preferences: Preferences,
  type: NotificationType,
  channel: string,
): boolean => !preferences.muted[type]?.includes(channel);

export const withoutChannel = (
  preferences: Preferences,
  channel: string,
): Preferences => ({
  ...preferences,
  muted: Object.fromEntries(
    Object.entries(preferences.muted).map(([type, ids]) => [
      type,
      ids.filter((id) => id !== channel),
    ]),
  ),
});

export const quietUntil = (quiet: QuietHours, now: Date): Date | undefined => {
  if (!quiet.enabled) return undefined;
  const at = localMinutes(now, quiet.timezone);
  const from = minutesOf(quiet.from);
  const to = minutesOf(quiet.to);
  const inside = from < to ? at >= from && at < to : at >= from || at < to;
  return inside ? nextLocalTime(now, quiet.to, quiet.timezone) : undefined;
};
