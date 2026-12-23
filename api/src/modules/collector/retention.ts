export interface RetentionInput {
  since: Date;
  retainedFrom: Date | null;
}

export interface CollectionWindow {
  since: Date;
  allHistory: boolean;
}

export const collectionWindow = ({
  since,
  retainedFrom,
}: RetentionInput): CollectionWindow => {
  if (retainedFrom && retainedFrom.getTime() > since.getTime()) {
    return { since: retainedFrom, allHistory: false };
  }
  return { since, allHistory: since.getTime() <= 0 };
};

export const measurementDue = (
  measuredAt: Date | null,
  now: number,
  intervalMs: number,
): boolean => measuredAt === null || now - measuredAt.getTime() >= intervalMs;

export interface HeldSeries {
  id: string;
  storedBars: number;
  trimmed: boolean;
}

export const allocateBars = (
  budget: number,
  series: readonly HeldSeries[],
): Map<string, number | null> => {
  const sorted = series.toSorted((a, b) => a.storedBars - b.storedBars);
  let remaining = budget;
  for (const [index, item] of sorted.entries()) {
    const share = Math.max(1, Math.floor(remaining / (sorted.length - index)));
    if (item.storedBars > share) {
      return new Map(series.map((entry) => [entry.id, share]));
    }
    remaining -= item.storedBars;
  }
  const trimmed = series.filter((item) => item.trimmed).length;
  const extra = trimmed === 0 ? 0 : Math.floor(remaining / trimmed);
  return new Map(
    series.map((item) => [
      item.id,
      item.trimmed ? item.storedBars + extra : null,
    ]),
  );
};

export interface StoredSpan {
  storedBars: number;
  storedFrom: Date | null;
  storedTo: Date | null;
}

export const extendedStart = (
  { storedBars, storedFrom, storedTo }: StoredSpan,
  maxBars: number,
): Date | null => {
  if (!storedFrom || !storedTo || storedBars < 2) return null;
  const msPerBar =
    (storedTo.getTime() - storedFrom.getTime()) / (storedBars - 1);
  if (msPerBar <= 0) return null;
  return new Date(
    storedFrom.getTime() - Math.max(0, maxBars - storedBars) * msPerBar,
  );
};
