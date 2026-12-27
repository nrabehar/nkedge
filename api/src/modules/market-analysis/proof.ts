import type { AnalysisSettings } from './analysis-settings';
import type { FrameReading } from './frame-reading';
import type { Bar } from './indicators';

export interface FrameHistory {
  stepMs: number;
  weight: number;
  readings: readonly FrameReading[];
}

export interface Proof {
  cases: number;
  hitRate: number;
  averageMove: number;
  tStat: number;
  goodPeriods: number;
  periods: number;
  horizonMinutes: number;
  from: number;
  to: number;
  passed: boolean;
}

export const combineScores = (
  parts: readonly { score: number; weight: number }[],
): number => {
  const total = parts.reduce((sum, part) => sum + part.weight, 0);
  return total === 0
    ? 0
    : parts.reduce((sum, part) => sum + part.score * part.weight, 0) / total;
};

const mean = (values: readonly number[]): number =>
  values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length;

const tStatOf = (values: readonly number[]): number => {
  if (values.length < 2) return 0;
  const average = mean(values);
  const variance =
    values.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    (values.length - 1);
  return variance === 0 ? 0 : average / Math.sqrt(variance / values.length);
};

type Rules = Pick<
  AnalysisSettings,
  | 'leanAt'
  | 'horizonBars'
  | 'minCases'
  | 'minTStat'
  | 'periods'
  | 'minGoodPeriods'
>;

export const proveReadings = (
  bars: readonly Bar[],
  frames: readonly FrameHistory[],
  rules: Rules,
  from: number,
): Proof | undefined => {
  const [base] = frames;
  if (!base) return undefined;
  const cursors = frames.map(() => -1);
  const results: { time: number; move: number }[] = [];
  const known = new Map(base.readings.map((item) => [item.time, item]));
  let freeFrom = 0;
  for (const [index, bar] of bars.entries()) {
    const reading = known.get(bar.time);
    const closedAt = bar.time + base.stepMs;
    if (!reading) continue;
    const parts = frames.flatMap((frame, position) => {
      let cursor = cursors[position] ?? -1;
      while (
        (frame.readings[cursor + 1]?.time ?? Infinity) + frame.stepMs <=
        closedAt
      )
        cursor += 1;
      cursors[position] = cursor;
      const found = frame.readings[cursor];
      return found ? [{ score: found.score, weight: frame.weight }] : [];
    });
    if (bar.time < from || index < freeFrom || parts.length < frames.length)
      continue;
    const exit = bars[index + rules.horizonBars];
    if (!exit) break;
    const score = combineScores(parts);
    if (Math.abs(score) < rules.leanAt) continue;
    const gross = Math.sign(score) * (exit.close - bar.close);
    const cost = score > 0 ? bar.spread : exit.spread;
    results.push({ time: bar.time, move: (gross - cost) / reading.atr });
    freeFrom = index + rules.horizonBars;
  }
  const first = results[0];
  const last = results.at(-1);
  const minutes = (rules.horizonBars * base.stepMs) / 60_000;
  if (!first || !last)
    return {
      cases: 0,
      hitRate: 0,
      averageMove: 0,
      tStat: 0,
      goodPeriods: 0,
      periods: rules.periods,
      horizonMinutes: minutes,
      from,
      to: bars.at(-1)?.time ?? from,
      passed: false,
    };
  const moves = results.map((result) => result.move);
  const span = (last.time - first.time + 1) / rules.periods;
  const goodPeriods = Array.from({ length: rules.periods }, (_, period) =>
    mean(
      results
        .filter(
          (result) => Math.floor((result.time - first.time) / span) === period,
        )
        .map((result) => result.move),
    ),
  ).filter((average) => average > 0).length;
  const tStat = tStatOf(moves);
  return {
    cases: moves.length,
    hitRate: moves.filter((move) => move > 0).length / moves.length,
    averageMove: mean(moves),
    tStat,
    goodPeriods,
    periods: rules.periods,
    horizonMinutes: minutes,
    from: first.time,
    to: last.time,
    passed:
      moves.length >= rules.minCases &&
      tStat >= rules.minTStat &&
      goodPeriods >= rules.minGoodPeriods,
  };
};
