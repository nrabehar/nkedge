export interface ConsensusRule<T> {
  parse: (text: string) => T | undefined;
  combine: (answers: readonly T[]) => T;
  distance: (answer: T, combined: T) => number;
}

export const median = (values: readonly number[]): number => {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return 0;
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

export const agreementOf = (distances: readonly number[]): number =>
  distances.length === 0
    ? 1
    : 1 -
      Math.min(
        1,
        distances.reduce((sum, value) => sum + value, 0) / distances.length,
      );

export interface ScoredAnswer {
  score: number;
  confidence: number;
}

export const scoreDistance = (a: ScoredAnswer, b: ScoredAnswer): number =>
  Math.min(1, Math.abs(a.score - b.score));

export const combineScores = (
  answers: readonly ScoredAnswer[],
): ScoredAnswer => {
  const score = median(answers.map((answer) => answer.score));
  const center = { score, confidence: 0 };
  const agreement = agreementOf(
    answers.map((answer) => scoreDistance(answer, center)),
  );
  const confidence =
    answers.reduce((sum, answer) => sum + answer.confidence, 0) /
    Math.max(1, answers.length);
  return { score, confidence: confidence * agreement };
};
