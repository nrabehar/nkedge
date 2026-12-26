import type { ToneObservation } from './bias-dataset';

const HISTORY_AGE_MS = 6 * 3_600_000;
const AI_METHOD = 'ai';

export interface ToneRow {
  method: string;
  score: number;
  confidence: number;
  document: {
    id: string;
    subject: string;
    kind: string;
    title: string;
    publishedAt: Date;
    seenAt: Date;
  };
}

export const documentKnownAt = (publishedAt: Date, seenAt: Date): number =>
  seenAt.getTime() - publishedAt.getTime() > HISTORY_AGE_MS
    ? publishedAt.getTime()
    : Math.max(publishedAt.getTime(), seenAt.getTime());

export const pickTones = (
  rows: readonly ToneRow[],
  preferAi: boolean,
): ToneObservation[] => {
  const chosen = new Map<string, ToneRow>();
  for (const row of rows) {
    const current = chosen.get(row.document.id);
    const better =
      !current ||
      (preferAi ? row.method === AI_METHOD : current.method === AI_METHOD);
    if (better) chosen.set(row.document.id, row);
  }
  return [...chosen.values()].map((row) => ({
    subject: row.document.subject,
    kind: row.document.kind,
    title: row.document.title,
    knownAt: documentKnownAt(row.document.publishedAt, row.document.seenAt),
    score: row.score,
    confidence: row.confidence,
  }));
};
