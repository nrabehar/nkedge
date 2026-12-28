export const median = (values: readonly number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = values.toSorted((a, b) => a - b);
  const middle = sorted.length >> 1;
  const high = sorted[middle] ?? 0;
  return sorted.length % 2 === 1
    ? high
    : ((sorted[middle - 1] ?? high) + high) / 2;
};

export const shareBelow = (values: readonly number[], value: number): number =>
  values.length === 0
    ? 0
    : values.filter((item) => item < value).length / values.length;

export const coinFlipChance = (successes: number, trials: number): number => {
  if (trials === 0) return 1;
  const extreme = Math.max(successes, trials - successes);
  let term = 0.5 ** trials;
  let tail = 0;
  for (let count = 0; count <= trials; count += 1) {
    if (count >= extreme) tail += term;
    term = (term * (trials - count)) / (count + 1);
  }
  return Math.min(1, tail * 2);
};

export const correlationOf = (
  a: readonly number[],
  b: readonly number[],
): number | null => {
  const count = Math.min(a.length, b.length);
  if (count < 3) return null;
  let sumA = 0;
  let sumB = 0;
  for (let index = 0; index < count; index += 1) {
    sumA += a[index];
    sumB += b[index];
  }
  const meanA = sumA / count;
  const meanB = sumB / count;
  let cross = 0;
  let squareA = 0;
  let squareB = 0;
  for (let index = 0; index < count; index += 1) {
    const da = a[index] - meanA;
    const db = b[index] - meanB;
    cross += da * db;
    squareA += da * da;
    squareB += db * db;
  }
  const scale = Math.sqrt(squareA * squareB);
  return scale === 0 ? null : cross / scale;
};

export const rounded = (value: number, digits = 6): number => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};
