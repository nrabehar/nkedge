const CENTRAL = {
  top: [
    -39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269,
    -30.66479806614716, 2.506628277459239,
  ],
  bottom: [
    -54.47609879822406, 161.5858368580409, -155.6989798598866,
    66.80131188771972, -13.28068155288572, 1,
  ],
} as const;

const TAIL = {
  top: [
    -0.007784894002430293, -0.3223964580411365, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ],
  bottom: [
    0.007784695709041462, 0.3224671290700398, 2.445134137142996,
    3.754408661907416, 1,
  ],
  below: 0.02425,
} as const;

const polynomial = (terms: readonly number[], x: number): number =>
  terms.reduce((sum, term) => sum * x + term, 0);

const upperQuantile = (share: number): number => {
  if (share < TAIL.below) {
    const q = Math.sqrt(-2 * Math.log(share));
    return -polynomial(TAIL.top, q) / polynomial(TAIL.bottom, q);
  }
  const q = 0.5 - share;
  const r = q * q;
  return (polynomial(CENTRAL.top, r) * q) / polynomial(CENTRAL.bottom, r);
};

export const requiredCertainty = (
  tests: number,
  acceptedLuckyPasses: number,
): number => {
  const share = acceptedLuckyPasses / Math.max(1, tests);
  return share >= 0.5 ? 0 : upperQuantile(share);
};

export const certaintyOf = (results: readonly number[]): number => {
  const count = results.length;
  if (count < 2) return 0;
  const average = results.reduce((sum, value) => sum + value, 0) / count;
  const variance =
    results.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    (count - 1);
  return variance === 0 ? 0 : average / Math.sqrt(variance / count);
};
