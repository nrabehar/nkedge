const round = (value: number): number => Math.round(value * 100) / 100;

export const profitFactor = (results: readonly number[]): number | null => {
  let gains = 0;
  let losses = 0;
  for (const result of results) {
    if (result > 0) gains += result;
    else losses -= result;
  }
  if (losses === 0) return gains > 0 ? null : 0;
  return gains / losses;
};

export const reachesProfitFactor = (
  factor: number | null,
  threshold: number,
): boolean => factor === null || factor >= threshold;

export const compoundedPercent = (results: readonly number[]): number =>
  (results.reduce((equity, result) => equity * (1 + result / 100), 1) - 1) *
  100;

export const shareQuantile = (
  values: readonly number[],
  share: number,
): number | null => {
  if (values.length === 0) return null;
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) * share)] ?? null;
};

export interface EquityPoint {
  time: number;
  percent: number;
}

export const equityCurve = (
  results: readonly { time: number; percent: number }[],
  limit: number,
): EquityPoint[] => {
  let equity = 1;
  const points = results.map((result) => {
    equity *= 1 + result.percent / 100;
    return { time: result.time, percent: round((equity - 1) * 100) };
  });
  if (points.length <= limit) return points;
  const step = (points.length - 1) / (limit - 1);
  return Array.from(
    { length: limit },
    (_, index) => points[Math.round(index * step)],
  ).filter((point) => point !== undefined);
};

export const maxDrawdownPercent = (results: readonly number[]): number => {
  let equity = 1;
  let peak = 1;
  let deepest = 0;
  for (const result of results) {
    equity *= 1 + result / 100;
    peak = Math.max(peak, equity);
    deepest = Math.max(deepest, (1 - equity / peak) * 100);
  }
  return deepest;
};
