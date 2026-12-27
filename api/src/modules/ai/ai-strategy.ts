export type AiStrategy =
  | { mode: 'fastest' }
  | { mode: 'consensus'; voters: number };

const FASTEST: AiStrategy = { mode: 'fastest' };

export const PURPOSE_STRATEGIES: Readonly<Record<string, AiStrategy>> = {
  central_bank_tone: { mode: 'consensus', voters: 3 },
  test: FASTEST,
};

export const strategyFor = (purpose: string): AiStrategy =>
  PURPOSE_STRATEGIES[purpose] ?? FASTEST;

const SPARE_HEADROOM = 0.25;

export const voterCount = (
  desired: number,
  headrooms: readonly number[],
): number =>
  Math.max(
    1,
    Math.min(
      desired,
      headrooms.filter((value) => value >= SPARE_HEADROOM).length,
    ),
  );
