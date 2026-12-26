import { parseResolution } from '#/market-data';

const INTRADAY_UNITS: ReadonlySet<string> = new Set(['M', 'H']);

export const isEligibleResolution = (code: string): boolean => {
  const parsed = parseResolution(code);
  return parsed !== undefined && INTRADAY_UNITS.has(parsed.unit);
};

export const eligibleResolutions = (
  wanted: readonly string[],
  collected: readonly string[],
): string[] => {
  const available = new Set(collected);
  return wanted.filter(
    (code) => available.has(code) && isEligibleResolution(code),
  );
};
