import { correlationTStat, spearman } from './bias-math';
import type { BiasSettings } from './bias-settings';

type ValidationSettings = BiasSettings['validation'];

export interface ValidationSample {
  at: number;
  signal: number;
  forward: number;
}

export interface FoldResult {
  from: string;
  to: string;
  samples: number;
  ic: number;
}

export interface ValidationResult {
  samples: number;
  ic: number;
  tStat: number;
  hitRate: number;
  folds: FoldResult[];
  passed: boolean;
}

const hitRateOf = (samples: readonly ValidationSample[]): number => {
  const directional = samples.filter(
    (sample) => sample.signal !== 0 && sample.forward !== 0,
  );
  if (directional.length === 0) return 0;
  const hits = directional.filter(
    (sample) => Math.sign(sample.signal) === Math.sign(sample.forward),
  ).length;
  return hits / directional.length;
};

const icOf = (samples: readonly ValidationSample[]): number =>
  spearman(
    samples.map((sample) => sample.signal),
    samples.map((sample) => sample.forward),
  );

const foldsOf = (
  samples: readonly ValidationSample[],
  count: number,
): FoldResult[] => {
  const size = Math.floor(samples.length / count);
  if (size < 3) return [];
  return Array.from({ length: count }, (_, index) => {
    const part = samples.slice(
      index * size,
      index === count - 1 ? samples.length : (index + 1) * size,
    );
    return {
      from: new Date(part[0].at).toISOString(),
      to: new Date(part.at(-1)!.at).toISOString(),
      samples: part.length,
      ic: icOf(part),
    };
  });
};

export const validate = (
  raw: readonly ValidationSample[],
  horizonMinutes: number,
  settings: ValidationSettings,
): ValidationResult => {
  const samples = raw
    .filter((sample) => sample.signal !== 0)
    .toSorted((a, b) => a.at - b.at);
  const ic = icOf(samples);
  const overlap = Math.max(1, horizonMinutes / settings.sampleEveryMinutes);
  const effective = Math.floor(samples.length / overlap);
  const tStat = correlationTStat(ic, effective);
  const folds = foldsOf(samples, settings.folds);
  const positive = folds.filter((fold) => fold.ic > 0).length;
  return {
    samples: samples.length,
    ic,
    tStat,
    hitRate: hitRateOf(samples),
    folds,
    passed:
      samples.length >= settings.minSamples &&
      ic >= settings.minIc &&
      tStat >= settings.minTStat &&
      positive >= settings.minPositiveFolds,
  };
};
