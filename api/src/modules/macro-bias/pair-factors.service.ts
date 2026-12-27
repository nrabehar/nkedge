import { setImmediate as breathe } from 'node:timers/promises';

import { Injectable } from '@nestjs/common';

import { BiasDatasetService } from './bias-dataset.service';
import { FACTORS, type Factor } from './bias-settings';
import { BiasSettingsService } from './bias-settings.service';
import { BiasStore } from './bias-store.service';
import { factorDifference } from './pair-bias';
import { subjectFactorsAt, type FactorValues } from './subject-factors';
import { pairOf } from './subject-pairs';

export type PairFactorValues = Partial<Record<Factor, number>>;

const DAY_MS = 86_400_000;
const CHUNK = 24;
const EMPTY: FactorValues = {};

const differences = (
  base: FactorValues,
  quote: FactorValues,
): PairFactorValues => {
  const values: PairFactorValues = {};
  for (const factor of FACTORS) {
    const value = factorDifference(base, quote, factor);
    if (value !== undefined) values[factor] = value;
  }
  return values;
};

@Injectable()
export class PairFactors {
  constructor(
    private readonly settings: BiasSettingsService,
    private readonly store: BiasStore,
    private readonly dataset: BiasDatasetService,
  ) {}

  async latest(symbol: string): Promise<PairFactorValues | undefined> {
    const settings = await this.settings.current();
    const pair = pairOf(symbol, settings.aliases);
    if (!pair) return undefined;
    const rows = new Map(
      (await this.store.latest()).map((row) => [row.subject, row.factors]),
    );
    return differences(
      rows.get(pair.base) ?? EMPTY,
      rows.get(pair.quote) ?? EMPTY,
    );
  }

  async replay(
    symbol: string,
    times: readonly number[],
    now: number,
  ): Promise<PairFactorValues[] | undefined> {
    const settings = await this.settings.current();
    const pair = pairOf(symbol, settings.aliases);
    const [first] = times;
    if (!pair || first === undefined) return undefined;
    const subjects = new Set([pair.base, pair.quote]);
    const loaded = await this.dataset.load(
      new Date(now),
      settings,
      Math.ceil((now - first) / DAY_MS),
    );
    const data = {
      ...loaded,
      events: loaded.events.filter((event) => subjects.has(event.subject)),
      upcoming: loaded.upcoming.filter((event) => subjects.has(event.subject)),
      tones: loaded.tones.filter((tone) => subjects.has(tone.subject)),
    };
    const result: PairFactorValues[] = [];
    for (const [index, time] of times.entries()) {
      const found = subjectFactorsAt(data, time, settings);
      result.push(
        differences(
          found.get(pair.base)?.factors ?? EMPTY,
          found.get(pair.quote)?.factors ?? EMPTY,
        ),
      );
      if (index % CHUNK === CHUNK - 1) await breathe();
    }
    return result;
  }
}
