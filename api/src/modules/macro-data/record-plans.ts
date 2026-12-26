import type { CalendarEvent, Observation } from '#/macro-sources';
import { actualKnownAt, estimatedAvailability, knownAt } from './known-at';

export interface StoredEvent {
  title: string;
  code: string;
  subject: string;
  importance: number;
  scheduledAt: Date;
  period: string | null;
  unit: string | null;
  actual: number | null;
  forecast: number | null;
  previous: number | null;
  firstActual: number | null;
  actualAt: Date | null;
  consensus: number | null;
  consensusAt: Date | null;
}

export interface StoredObservation {
  value: number;
  firstValue: number;
  availableAt: Date;
  revisedAt: Date | null;
}

const describeEvent = (event: CalendarEvent) => ({
  title: event.title,
  code: event.code,
  subject: event.subject,
  importance: event.importance,
  scheduledAt: event.scheduledAt,
  period: event.period,
  unit: event.unit,
  actual: event.actual,
  forecast: event.forecast,
  previous: event.previous,
});

const sameTime = (a: Date | null, b: Date | null): boolean =>
  (a?.getTime() ?? null) === (b?.getTime() ?? null);

const sameEvent = (stored: StoredEvent, next: StoredEvent): boolean =>
  stored.title === next.title &&
  stored.code === next.code &&
  stored.subject === next.subject &&
  stored.importance === next.importance &&
  sameTime(stored.scheduledAt, next.scheduledAt) &&
  stored.period === next.period &&
  stored.unit === next.unit &&
  stored.actual === next.actual &&
  stored.forecast === next.forecast &&
  stored.previous === next.previous &&
  stored.firstActual === next.firstActual &&
  sameTime(stored.actualAt, next.actualAt) &&
  stored.consensus === next.consensus &&
  sameTime(stored.consensusAt, next.consensusAt);

interface Consensus {
  consensus: number | null;
  consensusAt: Date | null;
}

const planConsensus = (
  stored: StoredEvent | undefined,
  event: CalendarEvent,
  now: Date,
): Consensus => {
  const released = stored?.actual != null || event.actual !== null;
  if (stored && (stored.actual !== null || stored.consensusAt !== null)) {
    if (released || stored.consensus === event.forecast) {
      return { consensus: stored.consensus, consensusAt: stored.consensusAt };
    }
  }
  if (released) return { consensus: event.forecast, consensusAt: null };
  return { consensus: event.forecast, consensusAt: now };
};

export const planEvent = (
  stored: StoredEvent | undefined,
  event: CalendarEvent,
  now: Date,
): StoredEvent | undefined => {
  const fields = describeEvent(event);
  const firstSeen = event.actual !== null && (stored?.actual ?? null) === null;
  const next: StoredEvent = {
    ...fields,
    firstActual: firstSeen ? event.actual : (stored?.firstActual ?? null),
    actualAt: firstSeen
      ? actualKnownAt(event.scheduledAt, now)
      : (stored?.actualAt ?? null),
    ...planConsensus(stored, event, now),
  };
  if (stored && event.actual === null && stored.actual !== null) {
    next.actual = stored.actual;
  }
  return stored && sameEvent(stored, next) ? undefined : next;
};

export const planObservation = (
  stored: StoredObservation | undefined,
  observation: Observation,
  lagHours: number,
  now: Date,
): StoredObservation | undefined => {
  if (!stored) {
    const estimate =
      observation.availableAt ??
      estimatedAvailability(observation.period, lagHours);
    return {
      value: observation.value,
      firstValue: observation.value,
      availableAt: knownAt(estimate, now),
      revisedAt: null,
    };
  }
  if (stored.value === observation.value) return undefined;
  return { ...stored, value: observation.value, revisedAt: now };
};
