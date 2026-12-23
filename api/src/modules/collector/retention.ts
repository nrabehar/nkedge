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
