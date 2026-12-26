import type { BiasDataset } from './bias-dataset';
import { FACTORS, type BiasSettings, type Factor } from './bias-settings';
import { factorDifference, pairBias } from './pair-bias';
import { subjectFactorsAt, type FactorValues } from './subject-factors';
import type { SubjectPair } from './subject-pairs';
import type { ValidationSample } from './validation';

const MINUTE_MS = 60_000;
const DAY_MS = 1440 * MINUTE_MS;

export const COMBINED = 'combined';
type ValidatedSignal = Factor | typeof COMBINED;

export interface PricePoint {
  at: number;
  price: number;
}

export interface PricedPair {
  pair: SubjectPair;
  prices: readonly PricePoint[];
}

const lastIndexAtOrBefore = (
  prices: readonly PricePoint[],
  time: number,
): number => {
  let low = 0;
  let high = prices.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (prices[middle].at <= time) low = middle + 1;
    else high = middle;
  }
  return low - 1;
};

const priceNear = (
  prices: readonly PricePoint[],
  time: number,
  toleranceMs: number,
): number | undefined => {
  const index = lastIndexAtOrBefore(prices, time);
  if (index < 0) return undefined;
  const point = prices[index];
  return time - point.at <= toleranceMs ? point.price : undefined;
};

export const forwardReturn = (
  prices: readonly PricePoint[],
  time: number,
  horizonMs: number,
  toleranceMs: number,
): number | undefined => {
  const start = priceNear(prices, time, toleranceMs);
  const end = priceNear(prices, time + horizonMs, toleranceMs);
  if (start === undefined || end === undefined || start <= 0 || end <= 0) {
    return undefined;
  }
  return Math.log(end / start);
};

const EMPTY: FactorValues = {};

export const sampleTimes = (
  now: number,
  settings: BiasSettings['validation'],
): number[] => {
  const step = settings.sampleEveryMinutes * MINUTE_MS;
  const longest = Math.max(...settings.horizonsMinutes) * MINUTE_MS;
  const start = Math.ceil((now - settings.lookbackDays * DAY_MS) / step) * step;
  const times: number[] = [];
  for (let time = start; time + longest <= now; time += step) times.push(time);
  return times;
};

export type ReplaySamples = Map<
  ValidatedSignal,
  Map<number, ValidationSample[]>
>;

export const replaySamples = (
  dataset: BiasDataset,
  pairs: readonly PricedPair[],
  times: readonly number[],
  settings: BiasSettings,
): ReplaySamples => {
  const signals: ValidatedSignal[] = [...FACTORS, COMBINED];
  const result: ReplaySamples = new Map(
    signals.map((signal) => [
      signal,
      new Map(settings.validation.horizonsMinutes.map((h) => [h, []])),
    ]),
  );
  const tolerance = 2 * settings.validation.sampleEveryMinutes * MINUTE_MS;
  for (const time of times) {
    const subjects = subjectFactorsAt(dataset, time, settings);
    for (const { pair, prices } of pairs) {
      const base = subjects.get(pair.base)?.factors ?? EMPTY;
      const quote = subjects.get(pair.quote)?.factors ?? EMPTY;
      const values = new Map<ValidatedSignal, number>();
      for (const factor of FACTORS) {
        const difference = factorDifference(base, quote, factor);
        if (difference !== undefined) values.set(factor, difference);
      }
      values.set(COMBINED, pairBias(base, quote, settings.weights).score);
      for (const horizon of settings.validation.horizonsMinutes) {
        const forward = forwardReturn(
          prices,
          time,
          horizon * MINUTE_MS,
          tolerance,
        );
        if (forward === undefined) continue;
        for (const [signal, value] of values) {
          result
            .get(signal)
            ?.get(horizon)
            ?.push({ at: time, signal: value, forward });
        }
      }
    }
  }
  return result;
};
