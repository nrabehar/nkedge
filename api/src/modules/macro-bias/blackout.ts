import type { BlackoutSettings } from './bias-settings';
import type { SubjectPair } from './subject-pairs';

const MINUTE_MS = 60_000;

export interface ScheduledRelease {
  subject: string;
  title: string;
  importance: number;
  scheduledAt: Date;
}

export interface Blackout {
  title: string;
  subject: string;
  scheduledAt: string;
  until: string;
}

export const blackoutWindow = (
  now: Date,
  settings: BlackoutSettings,
): { from: Date; to: Date } => ({
  from: new Date(now.getTime() - settings.afterMinutes * MINUTE_MS),
  to: new Date(now.getTime() + settings.beforeMinutes * MINUTE_MS),
});

export const blackoutFor = (
  pair: SubjectPair,
  releases: readonly ScheduledRelease[],
  now: Date,
  settings: BlackoutSettings,
): Blackout | undefined => {
  const { from, to } = blackoutWindow(now, settings);
  const hit = releases
    .filter(
      (release) =>
        (release.subject === pair.base || release.subject === pair.quote) &&
        release.importance >= settings.minImportance &&
        release.scheduledAt >= from &&
        release.scheduledAt <= to,
    )
    .toSorted((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime())[0];
  if (!hit) return undefined;
  return {
    title: hit.title,
    subject: hit.subject,
    scheduledAt: hit.scheduledAt.toISOString(),
    until: new Date(
      hit.scheduledAt.getTime() + settings.afterMinutes * MINUTE_MS,
    ).toISOString(),
  };
};
