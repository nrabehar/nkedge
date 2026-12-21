import { resolutionSeconds } from '#/market-data/market-data.types';

export interface SessionPlan {
  base: string;
  baseMs: number;
  targetMs: number;
}

const BASE_MAX_SECONDS = 3600;

export const planSession = (
  stored: readonly string[],
  target: string,
): SessionPlan | undefined => {
  const targetSeconds = resolutionSeconds(target);
  if (targetSeconds === undefined || targetSeconds <= BASE_MAX_SECONDS) {
    return undefined;
  }
  const candidates = stored.flatMap((code) => {
    const seconds = resolutionSeconds(code);
    return seconds !== undefined &&
      seconds <= BASE_MAX_SECONDS &&
      targetSeconds % seconds === 0
      ? [{ code, seconds }]
      : [];
  });
  const best = candidates.toSorted((a, b) => b.seconds - a.seconds)[0];
  return best
    ? {
        base: best.code,
        baseMs: best.seconds * 1000,
        targetMs: targetSeconds * 1000,
      }
    : undefined;
};
