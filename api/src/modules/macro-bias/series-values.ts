import type { BiasObservation, BiasSeries } from './bias-dataset';

const lastPeriodAtOrBefore = (
  observations: readonly BiasObservation[],
  period: number,
): number => {
  let low = 0;
  let high = observations.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (observations[middle].period <= period) low = middle + 1;
    else high = middle;
  }
  return low - 1;
};

const valueKnownAt = (observation: BiasObservation, time: number): number =>
  observation.revisedAt !== null && observation.revisedAt <= time
    ? observation.value
    : observation.firstValue;

const MAX_SCAN = 64;

export const latestKnown = (
  series: BiasSeries,
  period: number,
  time: number,
): BiasObservation | undefined => {
  const start = lastPeriodAtOrBefore(series.observations, period);
  for (let at = start; at >= 0 && start - at < MAX_SCAN; at -= 1) {
    const observation = series.observations[at];
    if (observation.availableAt <= time) return observation;
  }
  return undefined;
};

export const valueAt = (
  series: BiasSeries,
  period: number,
  time: number,
): number | undefined => {
  const observation = latestKnown(series, period, time);
  return observation ? valueKnownAt(observation, time) : undefined;
};

export const knownWindow = (
  series: BiasSeries,
  from: number,
  time: number,
): number[] => {
  const values: number[] = [];
  const end = lastPeriodAtOrBefore(series.observations, time);
  for (let at = end; at >= 0; at -= 1) {
    const observation = series.observations[at];
    if (observation.period < from) break;
    if (observation.availableAt <= time) {
      values.push(valueKnownAt(observation, time));
    }
  }
  return values.toReversed();
};

export const valueForPeriod = (
  series: BiasSeries,
  period: number,
  time: number,
): number | undefined => {
  const observation = latestKnown(series, period, time);
  if (!observation || observation.period !== period) return undefined;
  return valueKnownAt(observation, time);
};
