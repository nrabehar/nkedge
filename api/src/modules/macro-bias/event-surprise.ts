import { clamp, decay, standardDeviation } from './bias-math';
import type { BiasEvent, Driver, ScoredEvent } from './bias-dataset';
import type { BiasSettings } from './bias-settings';

type SurpriseSettings = BiasSettings['surprise'];

const HOUR_MS = 3_600_000;

const directionOf = (
  title: string,
  inversePatterns: readonly string[],
): number => {
  const lower = title.toLowerCase();
  return inversePatterns.some((pattern) =>
    lower.includes(pattern.toLowerCase()),
  )
    ? -1
    : 1;
};

const usable = (
  event: BiasEvent,
): event is BiasEvent & {
  actualAt: Date;
  firstActual: number;
  consensus: number;
} =>
  event.actualAt !== null &&
  event.firstActual !== null &&
  event.consensus !== null;

export const scoreEvents = (
  events: readonly BiasEvent[],
  settings: SurpriseSettings,
): ScoredEvent[] => {
  const released = events
    .filter(usable)
    .toSorted((a, b) => a.actualAt.getTime() - b.actualAt.getTime());
  const history = new Map<string, number[]>();
  const scored: ScoredEvent[] = [];
  for (const event of released) {
    const key = `${event.sourceId}|${event.code}`;
    const past = history.get(key) ?? [];
    const difference = event.firstActual - event.consensus;
    const sigma = standardDeviation(past);
    const trusted =
      event.consensusAt !== null || settings.trustBackfilledConsensus;
    if (trusted && past.length >= settings.minSamples && sigma > 0) {
      scored.push({
        subject: event.subject,
        title: event.title,
        importance: event.importance,
        scheduledAt: event.scheduledAt.getTime(),
        knownAt: event.actualAt.getTime(),
        z:
          directionOf(event.title, settings.inversePatterns) *
          clamp(difference / sigma, settings.clip),
      });
    }
    past.push(difference);
    history.set(key, past);
  }
  return scored;
};

const firstAtOrAfter = (
  events: readonly ScoredEvent[],
  time: number,
): number => {
  let low = 0;
  let high = events.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (events[middle].knownAt < time) low = middle + 1;
    else high = middle;
  }
  return low;
};

interface Cluster {
  subject: string;
  title: string;
  importance: number;
  knownAt: number;
  weightedZ: number;
  weightSum: number;
  weight: number;
}

const clustersBetween = (
  events: readonly ScoredEvent[],
  from: number,
  to: number,
  importanceWeights: SurpriseSettings['importanceWeights'],
): Cluster[] => {
  const clusters = new Map<string, Cluster>();
  const end = firstAtOrAfter(events, to + 1);
  for (let at = firstAtOrAfter(events, from + 1); at < end; at += 1) {
    const event = events[at];
    const weight = importanceWeights[event.importance] ?? 0;
    if (weight === 0) continue;
    const key = `${event.subject}|${event.scheduledAt}`;
    const cluster = clusters.get(key) ?? {
      subject: event.subject,
      title: event.title,
      importance: event.importance,
      knownAt: event.knownAt,
      weightedZ: 0,
      weightSum: 0,
      weight: 0,
    };
    cluster.weightedZ += event.z * weight;
    cluster.weightSum += weight;
    cluster.knownAt = Math.min(cluster.knownAt, event.knownAt);
    if (event.importance > cluster.importance) {
      cluster.importance = event.importance;
      cluster.title = event.title;
    }
    cluster.weight = Math.max(cluster.weight, weight);
    clusters.set(key, cluster);
  }
  return [...clusters.values()];
};

export interface SubjectSurprise {
  value: number;
  drivers: Driver[];
}

export const surpriseAt = (
  events: readonly ScoredEvent[],
  time: number,
  settings: SurpriseSettings,
): Map<string, SubjectSurprise> => {
  const from = time - settings.lookbackHours * HOUR_MS;
  const sums = new Map<string, { total: number; drivers: Driver[] }>();
  for (const cluster of clustersBetween(
    events,
    from,
    time,
    settings.importanceWeights,
  )) {
    const contribution =
      (cluster.weightedZ / cluster.weightSum) *
      cluster.weight *
      decay(time - cluster.knownAt, settings.halfLifeHours * HOUR_MS);
    const entry = sums.get(cluster.subject) ?? { total: 0, drivers: [] };
    entry.total += contribution;
    entry.drivers.push({
      factor: 'surprise',
      title: cluster.title,
      at: new Date(cluster.knownAt).toISOString(),
      value: contribution,
    });
    sums.set(cluster.subject, entry);
  }
  const result = new Map<string, SubjectSurprise>();
  for (const [subject, entry] of sums) {
    result.set(subject, {
      value: Math.tanh(entry.total / settings.scale),
      drivers: entry.drivers
        .toSorted((a, b) => Math.abs(b.value) - Math.abs(a.value))
        .slice(0, 5),
    });
  }
  return result;
};
