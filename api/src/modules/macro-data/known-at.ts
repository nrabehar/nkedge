const HOUR_MS = 3_600_000;
const HISTORY_AGE_MS = 6 * HOUR_MS;

export const knownAt = (estimate: Date, now: Date): Date =>
  now.getTime() - estimate.getTime() > HISTORY_AGE_MS ? estimate : now;

export const actualKnownAt = (scheduledAt: Date, now: Date): Date =>
  knownAt(scheduledAt, now);

export const estimatedAvailability = (period: Date, lagHours: number): Date =>
  new Date(period.getTime() + lagHours * HOUR_MS);
