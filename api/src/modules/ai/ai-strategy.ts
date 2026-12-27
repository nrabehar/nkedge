import type { AiPurposeSettings } from './ai-settings';

export type AiStrategy =
  | { mode: 'fastest' }
  | { mode: 'consensus'; voters: number };

export const strategyOf = ({ voters }: AiPurposeSettings): AiStrategy =>
  voters > 1 ? { mode: 'consensus', voters } : { mode: 'fastest' };

export const voterCount = (
  desired: number,
  headrooms: readonly number[],
  spareQuotaPercent: number,
): number =>
  Math.max(
    1,
    Math.min(
      desired,
      headrooms.filter((value) => value * 100 >= spareQuotaPercent).length,
    ),
  );
