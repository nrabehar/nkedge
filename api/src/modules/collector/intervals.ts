export interface Interval {
  from: number;
  to: number;
}

export const mergeIntervals = (intervals: Interval[]): Interval[] => {
  const sorted = intervals
    .filter((interval) => interval.to > interval.from)
    .toSorted((a, b) => a.from - b.from);
  const merged: Interval[] = [];
  for (const interval of sorted) {
    const last = merged[merged.length - 1];
    if (last && interval.from <= last.to) {
      last.to = Math.max(last.to, interval.to);
    } else {
      merged.push({ ...interval });
    }
  }
  return merged;
};

export const subtractIntervals = (
  range: Interval,
  covered: Interval[],
): Interval[] => {
  const gaps: Interval[] = [];
  let cursor = range.from;
  for (const interval of mergeIntervals(covered)) {
    if (interval.to <= cursor) continue;
    if (interval.from >= range.to) break;
    if (interval.from > cursor) gaps.push({ from: cursor, to: interval.from });
    cursor = Math.max(cursor, interval.to);
  }
  if (cursor < range.to) gaps.push({ from: cursor, to: range.to });
  return gaps;
};

export const splitInterval = (
  interval: Interval,
  sizeMs: number,
): Interval[] => {
  const parts: Interval[] = [];
  for (let from = interval.from; from < interval.to; from += sizeMs) {
    parts.push({ from, to: Math.min(from + sizeMs, interval.to) });
  }
  return parts;
};

export function* splitIntervalBackwards(
  interval: Interval,
  sizeMs: number,
): Generator<Interval> {
  for (let to = interval.to; to > interval.from; to -= sizeMs) {
    yield { from: Math.max(to - sizeMs, interval.from), to };
  }
}
