export interface FrameCoverage {
  resolution: string;
  since: number;
  addedAt: number;
  ranges: readonly { from: number; to: number }[];
}

const ENOUGH = 0.95;
const PATIENCE_MS = 3 * 86_400_000;

const coveredShare = (
  frame: FrameCoverage,
  from: number,
  now: number,
): number => {
  const start = Math.max(from, frame.since);
  if (start >= now) return 1;
  let reached = start;
  let covered = 0;
  for (const range of frame.ranges.toSorted((a, b) => a.from - b.from)) {
    const begin = Math.max(range.from, reached);
    const end = Math.min(range.to, now);
    if (end <= begin) continue;
    covered += end - begin;
    reached = end;
  }
  return covered / (now - start);
};

export const historyReady = (
  wanted: readonly string[],
  frames: readonly FrameCoverage[],
  from: number,
  now: number,
): boolean =>
  wanted.every((resolution) => {
    const frame = frames.find((item) => item.resolution === resolution);
    if (!frame) return false;
    return (
      coveredShare(frame, from, now) >= ENOUGH ||
      now - frame.addedAt > PATIENCE_MS
    );
  });
