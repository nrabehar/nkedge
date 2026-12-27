import { mean } from './bias-math';
import type { BiasSeries, Driver, UpcomingEvent } from './bias-dataset';
import type { BiasSettings } from './bias-settings';
import { valueForPeriod } from './series-values';

const HOUR_MS = 3_600_000;

type AnticipationSettings = BiasSettings['anticipation'];

export interface SubjectAnticipation {
  value: number;
  drivers: Driver[];
}

const previousMonth = (time: number): number => {
  const date = new Date(time);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1);
};

const isKnownAhead = (
  event: UpcomingEvent,
  time: number,
  horizonHours: number,
): boolean =>
  event.scheduledAt > time &&
  event.scheduledAt <= time + horizonHours * HOUR_MS &&
  event.consensusAt <= time;

export const anticipationAt = (
  upcoming: readonly UpcomingEvent[],
  series: readonly BiasSeries[],
  time: number,
  settings: AnticipationSettings,
): Map<string, SubjectAnticipation> => {
  const found = new Map<string, { values: number[]; drivers: Driver[] }>();
  for (const map of settings.maps) {
    const nowcast = series.find((item) => item.key === map.ref);
    if (!nowcast) continue;
    const pattern = new RegExp(map.pattern, 'i');
    const seen = new Set<string>();
    for (const event of upcoming) {
      if (!pattern.test(event.title)) continue;
      if (!isKnownAhead(event, time, settings.horizonHours)) continue;
      const release = `${event.subject}:${new Date(event.scheduledAt).toISOString().slice(0, 10)}`;
      if (seen.has(release)) continue;
      const expected = valueForPeriod(
        nowcast,
        previousMonth(event.scheduledAt),
        time,
      );
      if (expected === undefined) continue;
      seen.add(release);
      const value =
        Math.tanh((expected - event.consensus) / map.scale) * map.sign;
      const entry = found.get(event.subject) ?? { values: [], drivers: [] };
      entry.values.push(value);
      entry.drivers.push({
        factor: 'anticipation',
        title: event.title,
        at: new Date(event.scheduledAt).toISOString(),
        value,
      });
      found.set(event.subject, entry);
    }
  }
  return new Map(
    [...found].map(([subject, entry]) => [
      subject,
      { value: mean(entry.values), drivers: entry.drivers },
    ]),
  );
};
