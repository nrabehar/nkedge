import { FACTORS, type Factor, type FactorWeights } from './bias-settings';
import type { FactorValues } from './subject-factors';

export interface PairBias {
  score: number;
  contributions: Partial<Record<Factor, number>>;
}

export const factorDifference = (
  base: FactorValues,
  quote: FactorValues,
  factor: Factor,
): number | undefined => {
  const b = base[factor];
  const q = quote[factor];
  if (b === undefined && q === undefined) return undefined;
  return ((b ?? 0) - (q ?? 0)) / 2;
};

export const pairBias = (
  base: FactorValues,
  quote: FactorValues,
  weights: FactorWeights,
): PairBias => {
  const contributions: Partial<Record<Factor, number>> = {};
  let total = 0;
  for (const factor of FACTORS) {
    const difference = factorDifference(base, quote, factor);
    if (difference === undefined || weights[factor] === 0) continue;
    contributions[factor] = weights[factor] * difference;
    total += contributions[factor];
  }
  return { score: Math.tanh(total), contributions };
};

export const gatedWeights = (
  weights: FactorWeights,
  passed: ReadonlySet<Factor>,
  enforce: boolean,
): FactorWeights => {
  if (!enforce) return weights;
  const gated = { ...weights };
  for (const factor of FACTORS) {
    if (!passed.has(factor)) gated[factor] = 0;
  }
  return gated;
};
