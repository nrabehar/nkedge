const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const DAY_MS = 24 * 60 * MINUTE_MS;
const FIRST_RETRY_MS = 30 * SECOND_MS;

export interface Window {
  from: Date;
  to: Date;
}

export interface WindowSettings {
  lookbackDays: number;
  lookaheadDays: number;
  backfillChunksPerRun: number;
}

export interface BurstSettings {
  burstImportance: number;
  burstBeforeSeconds: number;
  burstAfterSeconds: number;
}

export interface ScheduledRelease {
  scheduledAt: Date;
  importance: number;
  actual: number | null;
}

const daysBefore = (date: Date, days: number): Date =>
  new Date(date.getTime() - days * DAY_MS);

export const chunkWindows = (
  from: Date,
  to: Date,
  maxDays: number,
): Window[] => {
  const windows: Window[] = [];
  const step = maxDays * DAY_MS;
  for (let start = from.getTime(); start < to.getTime(); start += step) {
    windows.push({
      from: new Date(start),
      to: new Date(Math.min(start + step, to.getTime())),
    });
  }
  return windows;
};

export const liveWindow = (now: Date, settings: WindowSettings): Window => ({
  from: daysBefore(now, settings.lookbackDays),
  to: daysBefore(now, -settings.lookaheadDays),
});

export const historyStart = (historyFrom: string): Date =>
  new Date(`${historyFrom}T00:00:00Z`);

export const backfillPlan = (
  backfilledFrom: Date | null,
  start: Date,
  now: Date,
  maxDays: number,
  settings: WindowSettings,
): BackfillPlan => {
  let end = backfilledFrom ?? liveWindow(now, settings).from;
  const windows: Window[] = [];
  while (windows.length < settings.backfillChunksPerRun && end > start) {
    const from = new Date(
      Math.max(start.getTime(), end.getTime() - maxDays * DAY_MS),
    );
    windows.push({ from, to: end });
    end = from;
  }
  return { windows, reached: end, complete: end <= start };
};

export interface BackfillPlan {
  windows: Window[];
  reached: Date;
  complete: boolean;
}

export const retryDelayMs = (
  failures: number,
  maxBackoffMinutes: number,
  retryAfterMs: number | undefined,
): number => {
  const backoff = Math.min(
    maxBackoffMinutes * MINUTE_MS,
    FIRST_RETRY_MS * 2 ** Math.max(0, failures - 1),
  );
  return Math.max(backoff, retryAfterMs ?? 0);
};

export const inBurst = (
  releases: readonly ScheduledRelease[],
  now: Date,
  settings: BurstSettings,
): boolean =>
  releases.some((release) => {
    if (release.actual !== null) return false;
    if (release.importance < settings.burstImportance) return false;
    const opens =
      release.scheduledAt.getTime() - settings.burstBeforeSeconds * SECOND_MS;
    const closes =
      release.scheduledAt.getTime() + settings.burstAfterSeconds * SECOND_MS;
    return now.getTime() >= opens && now.getTime() <= closes;
  });

export const burstWindow = (now: Date, settings: BurstSettings): Window => ({
  from: new Date(now.getTime() - settings.burstAfterSeconds * SECOND_MS),
  to: new Date(
    now.getTime() + settings.burstBeforeSeconds * SECOND_MS + MINUTE_MS,
  ),
});

export const seriesSince = (
  lastPeriod: Date | undefined,
  overlapDays: number,
): Date | undefined =>
  lastPeriod ? daysBefore(lastPeriod, overlapDays) : undefined;

export const byUrgency = <
  T extends { state: { nextRunAt: Date | null } | null },
>(
  sources: readonly T[],
): T[] => {
  const dueAt = (source: T): number =>
    source.state?.nextRunAt?.getTime() ?? Number.NEGATIVE_INFINITY;
  return sources.toSorted((a, b) => {
    const first = dueAt(a);
    const second = dueAt(b);
    if (first === second) return 0;
    return first < second ? -1 : 1;
  });
};
