import { anticipationAt } from './anticipation-factor';
import type { BiasDataset, Driver } from './bias-dataset';
import { FACTORS, type BiasSettings, type Factor } from './bias-settings';
import { surpriseAt } from './event-surprise';
import {
  expectationsAt,
  fundingAt,
  geoAt,
  positioningAt,
  ratesAt,
  riskAt,
} from './series-factors';
import { toneAt } from './tone-factor';

export type FactorValues = Partial<Record<Factor, number>>;

export interface SubjectFactors {
  factors: FactorValues;
  drivers: Driver[];
}

export const subjectFactorsAt = (
  dataset: BiasDataset,
  time: number,
  settings: BiasSettings,
): Map<string, SubjectFactors> => {
  const result = new Map<string, SubjectFactors>();
  const entry = (subject: string): SubjectFactors => {
    const existing = result.get(subject);
    if (existing) return existing;
    const created: SubjectFactors = { factors: {}, drivers: [] };
    result.set(subject, created);
    return created;
  };
  for (const [subject, surprise] of surpriseAt(
    dataset.events,
    time,
    settings.surprise,
  )) {
    const item = entry(subject);
    item.factors.surprise = surprise.value;
    item.drivers.push(...surprise.drivers);
  }
  for (const [subject, tone] of toneAt(dataset.tones, time, settings.tone)) {
    const item = entry(subject);
    item.factors.tone = tone.value;
    item.drivers.push(...tone.drivers);
  }
  for (const [subject, anticipation] of anticipationAt(
    dataset.upcoming,
    dataset.series,
    time,
    settings.anticipation,
  )) {
    const item = entry(subject);
    item.factors.anticipation = anticipation.value;
    item.drivers.push(...anticipation.drivers);
  }
  const seriesFactors: [Factor, Map<string, number>][] = [
    ['rates', ratesAt(dataset.series, time, settings.rates)],
    [
      'expectations',
      expectationsAt(dataset.series, time, settings.expectations),
    ],
    ['risk', riskAt(dataset.series, time, settings.risk)],
    ['geo', geoAt(dataset.series, time, settings.geo)],
    ['positioning', positioningAt(dataset.series, time, settings.positioning)],
    ['funding', fundingAt(dataset.series, time, settings.funding)],
  ];
  for (const [factor, values] of seriesFactors) {
    for (const [subject, value] of values)
      entry(subject).factors[factor] = value;
  }
  return result;
};

export const subjectScore = (
  factors: FactorValues,
  weights: BiasSettings['weights'],
): number => {
  let weighted = 0;
  let total = 0;
  for (const factor of FACTORS) {
    const value = factors[factor];
    if (value === undefined) continue;
    weighted += weights[factor] * value;
    total += weights[factor];
  }
  return total === 0 ? 0 : weighted / total;
};
