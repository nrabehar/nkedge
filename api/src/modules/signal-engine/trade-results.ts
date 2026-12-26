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
