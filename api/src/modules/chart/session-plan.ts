import {
  isCalendarResolution,
  resolutionSeconds,
} from '#/market-data/market-data.types';

export interface SessionPlan {
  base: string;
  baseMs: number;
  targetMs: number;
}

export interface StoredSeries {
  collected: readonly string[];
  live: readonly string[];
}

const BASE_MAX_SECONDS = 3600;

const candidatesFor = (codes: readonly string[], targetSeconds: number) =>
  codes.flatMap((code) => {
    const seconds = isCalendarResolution(code)
      ? undefined
      : resolutionSeconds(code);
    return seconds !== undefined &&
      seconds < targetSeconds &&
      seconds <= BASE_MAX_SECONDS &&
      targetSeconds % seconds === 0
      ? [{ code, seconds }]
      : [];
  });

export const planSession = (
  stored: StoredSeries,
  target: string,
): SessionPlan | undefined => {
  if (isCalendarResolution(target)) return undefined;
  const targetSeconds = resolutionSeconds(target);
  if (targetSeconds === undefined) return undefined;
  const collected = candidatesFor(stored.collected, targetSeconds);
  const candidates =
    collected.length > 0 || stored.collected.includes(target)
      ? collected
      : candidatesFor(stored.live, targetSeconds);
  const best = candidates.toSorted((a, b) => b.seconds - a.seconds)[0];
  return best
    ? {
        base: best.code,
        baseMs: best.seconds * 1000,
        targetMs: targetSeconds * 1000,
      }
    : undefined;
};
