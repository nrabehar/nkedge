export const clamp = (value: number, limit: number): number =>
  Math.max(-limit, Math.min(limit, value));

export const decay = (ageMs: number, halfLifeMs: number): number =>
  0.5 ** (ageMs / halfLifeMs);

export const mean = (values: readonly number[]): number =>
  values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length;

export const standardDeviation = (values: readonly number[]): number => {
  if (values.length < 2) return 0;
  const average = mean(values);
  const squares = values.reduce(
    (sum, value) => sum + (value - average) ** 2,
    0,
  );
  return Math.sqrt(squares / (values.length - 1));
};

const ranks = (values: readonly number[]): number[] => {
  const order = values
    .map((value, index) => ({ value, index }))
    .toSorted((a, b) => a.value - b.value);
  const result = Array.from({ length: values.length }, () => 0);
  let start = 0;
  while (start < order.length) {
    let end = start;
    while (
      end + 1 < order.length &&
      order[end + 1].value === order[start].value
    ) {
      end += 1;
    }
    const rank = (start + end) / 2 + 1;
    for (let at = start; at <= end; at += 1) result[order[at].index] = rank;
    start = end + 1;
  }
  return result;
};

const pearson = (xs: readonly number[], ys: readonly number[]): number => {
  const mx = mean(xs);
  const my = mean(ys);
  let numerator = 0;
  let sx = 0;
  let sy = 0;
  for (let at = 0; at < xs.length; at += 1) {
    const dx = xs[at] - mx;
    const dy = ys[at] - my;
    numerator += dx * dy;
    sx += dx * dx;
    sy += dy * dy;
  }
  return sx === 0 || sy === 0 ? 0 : numerator / Math.sqrt(sx * sy);
};

export const spearman = (
  xs: readonly number[],
  ys: readonly number[],
): number => (xs.length < 3 ? 0 : pearson(ranks(xs), ranks(ys)));

export const correlationTStat = (
  correlation: number,
  samples: number,
): number => {
  if (samples < 3 || Math.abs(correlation) >= 1) return 0;
  return (
    (correlation * Math.sqrt(samples - 2)) / Math.sqrt(1 - correlation ** 2)
  );
};
