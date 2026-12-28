import type { NotificationSettings } from './notification-settings';
import type { NotificationType } from './notification-types';
import { quietUntil, wants, type Preferences } from './preferences';

const RETRY_GROWTH = 6;
const MAX_RETRY_MS = 3_600_000;
const JITTER = 0.2;

export interface PlannedDelivery {
  channelId: string;
  status: 'pending' | 'skipped';
  held: boolean;
  nextAt: Date;
  reason: string | null;
}

export const planDeliveries = (
  notification: { type: NotificationType; urgent: boolean },
  channelIds: readonly string[],
  preferences: Preferences,
  now: Date,
): PlannedDelivery[] => {
  const until = notification.urgent
    ? undefined
    : quietUntil(preferences.quiet, now);
  return channelIds
    .filter((channelId) => wants(preferences, notification.type, channelId))
    .map((channelId) => {
      if (!until) {
        return {
          channelId,
          status: 'pending',
          held: false,
          nextAt: now,
          reason: null,
        };
      }
      const later = preferences.quiet.after === 'summary';
      return {
        channelId,
        status: later ? 'pending' : 'skipped',
        held: later,
        nextAt: later ? until : now,
        reason: 'quiet_hours',
      };
    });
};

export const retryDelayMs = (
  attempt: number,
  settings: Pick<NotificationSettings, 'firstRetrySeconds'>,
  retryAfterMs = 0,
  random = Math.random(),
): number => {
  const base =
    settings.firstRetrySeconds * 1000 * RETRY_GROWTH ** (attempt - 1);
  const spread = 1 - JITTER + 2 * JITTER * random;
  return Math.max(Math.min(base, MAX_RETRY_MS) * spread, retryAfterMs);
};
