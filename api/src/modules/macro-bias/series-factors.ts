import { clamp, mean, standardDeviation } from './bias-math';
import type { BiasSeries } from './bias-dataset';
import type { BiasSettings } from './bias-settings';
import { knownWindow, latestKnown, valueAt } from './series-values';
import { curveKey, curveSeries } from './vol-curve';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;
const PERCENT_TO_BP = 100;

const averageBySubject = (
  entries: readonly { subject: string; value: number }[],
): Map<string, number> => {
  const grouped = new Map<string, number[]>();
  for (const entry of entries) {
    grouped.set(entry.subject, [
      ...(grouped.get(entry.subject) ?? []),
      entry.value,
    ]);
  }
  return new Map(
    [...grouped].map(([subject, values]) => [subject, mean(values)]),
  );
};

export const ratesAt = (
  series: readonly BiasSeries[],
  time: number,
  settings: BiasSettings['rates'],
): Map<string, number> => {
  const wanted = new Set(settings.refs);
  const entries = series
    .filter((item) => wanted.has(item.key))
    .flatMap((item) => {
      const now = valueAt(item, time, time);
      const before = valueAt(item, time - settings.horizonDays * DAY_MS, time);
      if (now === undefined || before === undefined) return [];
      const change = (now - before) * PERCENT_TO_BP;
      return [
        { subject: item.subject, value: Math.tanh(change / settings.scaleBp) },
      ];
    });
  return averageBySubject(entries);
};

export const expectationsAt = (
  series: readonly BiasSeries[],
  time: number,
  settings: BiasSettings['expectations'],
): Map<string, number> => {
  const entries = series
    .filter((item) => item.kind === 'policy_expectation')
    .flatMap((item) => {
      const observation = latestKnown(item, time, time);
      if (!observation) return [];
      if (time - observation.availableAt > settings.maxAgeHours * HOUR_MS)
        return [];
      return [{ subject: item.subject, value: observation.value }];
    });
  const averaged = averageBySubject(entries);
  return new Map(
    [...averaged].map(([subject, bp]) => [
      subject,
      Math.tanh(bp / settings.scaleBp),
    ]),
  );
};

const zScoreOf = (
  window: readonly number[],
  recentCount: number,
): number | undefined => {
  const sigma = standardDeviation(window);
  if (sigma === 0) return undefined;
  return (mean(window.slice(-recentCount)) - mean(window)) / sigma;
};

const spreadToHavens = (
  levels: readonly number[],
  havens: Record<string, number>,
): Map<string, number> => {
  if (levels.length === 0) return new Map();
  const riskOff = Math.tanh(mean(levels) / 2);
  return new Map(
    Object.entries(havens).map(([subject, haven]) => [
      subject,
      clamp(haven * riskOff, 1),
    ]),
  );
};

const stressLevels = (
  series: readonly BiasSeries[],
  time: number,
  refs: readonly string[],
  lookbackDays: number,
  minPoints: number,
  recentCount: number,
): number[] => {
  const wanted = new Set(refs);
  return series
    .filter((item) => wanted.has(item.key))
    .flatMap((item) => {
      const window = knownWindow(item, time - lookbackDays * DAY_MS, time);
      if (window.length < minPoints) return [];
      const level = zScoreOf(window, recentCount);
      return level === undefined ? [] : [level];
    });
};

export const riskAt = (
  series: readonly BiasSeries[],
  time: number,
  settings: BiasSettings['risk'],
): Map<string, number> =>
  spreadToHavens(
    stressLevels(
      [...series, ...curveSeries(series, settings.curves)],
      time,
      [...settings.refs, ...settings.curves.map(curveKey)],
      settings.lookbackDays,
      20,
      1,
    ),
    settings.havens,
  );

export const geoAt = (
  series: readonly BiasSeries[],
  time: number,
  settings: BiasSettings['geo'],
): Map<string, number> =>
  spreadToHavens(
    stressLevels(
      series,
      time,
      settings.refs,
      settings.lookbackDays,
      60,
      settings.smoothingDays,
    ),
    settings.havens,
  );

export const contrarianScore = (index: number, extreme: number): number => {
  if (index >= 100 - extreme) return -(index - (100 - extreme)) / extreme;
  if (index <= extreme) return (extreme - index) / extreme;
  return 0;
};

export const positioningAt = (
  series: readonly BiasSeries[],
  time: number,
  settings: BiasSettings['positioning'],
): Map<string, number> => {
  const entries = series
    .filter((item) => item.kind === 'positioning')
    .flatMap((item) => {
      const window = knownWindow(
        item,
        time - settings.lookbackWeeks * WEEK_MS,
        time,
      );
      if (window.length < 26) return [];
      const low = Math.min(...window);
      const high = Math.max(...window);
      if (high === low) return [];
      const index = ((window.at(-1)! - low) / (high - low)) * 100;
      return [
        {
          subject: item.subject,
          value: contrarianScore(index, settings.extreme),
        },
      ];
    });
  return averageBySubject(entries);
};

export const fundingAt = (
  series: readonly BiasSeries[],
  time: number,
  settings: BiasSettings['funding'],
): Map<string, number> => {
  const entries = series
    .filter((item) => item.kind === 'funding')
    .flatMap((item) => {
      const window = knownWindow(
        item,
        time - settings.lookbackDays * DAY_MS,
        time,
      );
      const recent = knownWindow(
        item,
        time - settings.smoothingHours * HOUR_MS,
        time,
      );
      if (window.length < 90 || recent.length === 0) return [];
      const level = mean(recent);
      const rank =
        (window.filter((value) => value <= level).length / window.length) * 100;
      return [
        {
          subject: item.subject,
          value: contrarianScore(rank, settings.extreme),
        },
      ];
    });
  return averageBySubject(entries);
};
