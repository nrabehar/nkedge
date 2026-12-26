import { setImmediate as yieldToLoop } from 'node:timers/promises';

import { Injectable, Logger } from '@nestjs/common';

import type { BiasSettings } from './bias-settings';
import { BiasDatasetService } from './bias-dataset.service';
import { BiasPricesService } from './bias-prices.service';
import { BiasStore, type StoredValidation } from './bias-store.service';
import { replaySamples, sampleTimes, type ReplaySamples } from './replay';
import { subjectFactorsAt, subjectScore } from './subject-factors';
import { validate, type ValidationSample } from './validation';

const DAY_MS = 86_400_000;
const CHUNK = 96;

const mergeSamples = (into: ReplaySamples, part: ReplaySamples): void => {
  for (const [signal, horizons] of part) {
    for (const [horizon, samples] of horizons) {
      const target = into.get(signal)?.get(horizon);
      if (target) target.push(...samples);
    }
  }
};

@Injectable()
export class BiasEngine {
  private readonly logger = new Logger(BiasEngine.name);

  constructor(
    private readonly dataset: BiasDatasetService,
    private readonly prices: BiasPricesService,
    private readonly store: BiasStore,
  ) {}

  async snapshot(now: Date, settings: BiasSettings): Promise<number> {
    const data = await this.dataset.load(now, settings);
    const subjects = subjectFactorsAt(data, now.getTime(), settings);
    const rows = [...subjects].map(([subject, values]) => ({
      subject,
      factors: values.factors,
      drivers: values.drivers,
      score: subjectScore(values.factors, settings.weights),
    }));
    await this.store.saveSnapshot(now, rows);
    await this.store.prune(
      new Date(now.getTime() - settings.retentionDays * DAY_MS),
    );
    return rows.length;
  }

  async validate(
    now: Date,
    settings: BiasSettings,
  ): Promise<StoredValidation[]> {
    const [data, pairs] = await Promise.all([
      this.dataset.load(now, settings, settings.validation.lookbackDays),
      this.prices.pairs(now, settings),
    ]);
    const times = sampleTimes(now.getTime(), settings.validation);
    const samples = replaySamples(data, pairs, [], settings);
    for (let start = 0; start < times.length; start += CHUNK) {
      mergeSamples(
        samples,
        replaySamples(data, pairs, times.slice(start, start + CHUNK), settings),
      );
      await yieldToLoop();
    }
    const results: StoredValidation[] = [];
    for (const [signal, horizons] of samples) {
      for (const [horizon, list] of horizons) {
        results.push(this.result(signal, horizon, list, now, settings));
      }
    }
    await this.store.saveValidations(results);
    const passed = results
      .filter((row) => row.passed)
      .map((row) => `${row.factor}@${row.horizonMinutes}`);
    this.logger.log(
      `validated ${pairs.length} pairs over ${times.length} times, passed: ${passed.join(', ') || 'none'}`,
    );
    return results;
  }

  private result(
    factor: string,
    horizonMinutes: number,
    samples: readonly ValidationSample[],
    now: Date,
    settings: BiasSettings,
  ): StoredValidation {
    return {
      factor,
      horizonMinutes,
      computedAt: now,
      ...validate(samples, horizonMinutes, settings.validation),
    };
  }
}
