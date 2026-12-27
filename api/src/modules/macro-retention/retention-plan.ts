import type { MacroSettings } from '#/macro-data';

const DAY_MS = 86_400_000;

export interface RetentionCutoffs {
  events: Date | null;
  observations: Date | null;
  documents: Date | null;
  documentBodies: Date;
  aiCalls: Date;
}

const daysAgo = (now: Date, days: number): Date =>
  new Date(now.getTime() - days * DAY_MS);

const optionalCutoff = (now: Date, days: number | null): Date | null =>
  days === null ? null : daysAgo(now, days);

export const retentionCutoffs = (
  settings: MacroSettings,
  now: Date,
): RetentionCutoffs => ({
  events: optionalCutoff(now, settings.eventsRetentionDays),
  observations: optionalCutoff(now, settings.observationsRetentionDays),
  documents: optionalCutoff(now, settings.documentsRetentionDays),
  documentBodies: daysAgo(now, settings.documentBodyDays),
  aiCalls: daysAgo(now, settings.aiCallsRetentionDays),
});
