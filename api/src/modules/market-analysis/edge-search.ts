import { z } from 'zod';

import {
  ECONOMY_GROUPS,
  edgeRuleSchema,
  joinScores,
  STYLES,
  type EconomyGroup,
  type EdgeRule,
  type Style,
} from './edge-rule';

const QUANTILES = [0.5, 0.8] as const;
const HORIZON_MINUTES = [60, 240, 1440] as const;

const statsSchema = z.object({
  cases: z.number(),
  hitRate: z.number(),
  averageMove: z.number(),
  tStat: z.number(),
  goodPeriods: z.number(),
  periods: z.number(),
  from: z.number(),
  to: z.number(),
});
export type EdgeStats = z.infer<typeof statsSchema>;

export const edgeResultSchema = z.object({
  status: z.enum(['found', 'failed_unseen', 'none', 'short_history']),
  trials: z.number(),
  requiredTStat: z.number(),
  stepMinutes: z.number(),
  best: z
    .object({
      rule: edgeRuleSchema,
      search: statsSchema,
      unseen: statsSchema.nullable(),
    })
    .nullable(),
});
export type EdgeResult = z.infer<typeof edgeResultSchema>;

export interface EdgeData {
  stepMs: number;
  times: Float64Array;
  closes: Float64Array;
  spreads: Float64Array;
  ranges: Float64Array;
  styles: ReadonlyMap<Style, Float64Array>;
  economy: ReadonlyMap<EconomyGroup, Float64Array>;
}

export interface EdgeRules {
  unseenPercent: number;
  minCases: number;
  minUnseenCases: number;
  minTStat: number;
  periods: number;
  minGoodPeriods: number;
}

const UNSEEN_PERIODS = 3;

const statsOf = (
  data: EdgeData,
  score: (index: number) => number,
  range: readonly [number, number],
  rule: Pick<EdgeRule, 'horizonBars' | 'threshold'>,
  periods: number,
): EdgeStats => {
  const [from, to] = range;
  const moves: number[] = [];
  const when: number[] = [];
  const last = to - rule.horizonBars;
  for (let index = from; index < last; index += 1) {
    const value = score(index);
    if (value === 0 || Math.abs(value) < rule.threshold) continue;
    const exit = index + rule.horizonBars;
    const change = (data.closes[exit] ?? 0) - (data.closes[index] ?? 0);
    const cost = (value > 0 ? data.spreads[index] : data.spreads[exit]) ?? 0;
    moves.push((Math.sign(value) * change - cost) / (data.ranges[index] ?? 1));
    when.push(index);
    index = exit - 1;
  }
  const count = moves.length;
  const average =
    count === 0 ? 0 : moves.reduce((sum, move) => sum + move, 0) / count;
  const variance =
    count < 2
      ? 0
      : moves.reduce((sum, move) => sum + (move - average) ** 2, 0) /
        (count - 1);
  const width = (to - from) / periods;
  const sums = Array.from({ length: periods }, () => 0);
  for (const [position, index] of when.entries()) {
    const period = Math.min(periods - 1, Math.floor((index - from) / width));
    sums[period] = (sums[period] ?? 0) + (moves[position] ?? 0);
  }
  return {
    cases: count,
    hitRate: count === 0 ? 0 : moves.filter((move) => move > 0).length / count,
    averageMove: average,
    tStat: variance === 0 ? 0 : average / Math.sqrt(variance / count),
    goodPeriods: sums.filter((sum) => sum > 0).length,
    periods,
    from: data.times[from] ?? 0,
    to: data.times[to - 1] ?? 0,
  };
};

const quantile = (
  score: (index: number) => number,
  range: readonly [number, number],
  share: number,
): number => {
  const sizes: number[] = [];
  for (let index = range[0]; index < range[1]; index += 1) {
    const size = Math.abs(score(index));
    if (size > 0) sizes.push(size);
  }
  sizes.sort((a, b) => a - b);
  return sizes[Math.floor(sizes.length * share)] ?? Infinity;
};

interface Family {
  style: Style | null;
  economy: EconomyGroup | null;
}

export const families = (hasEconomy: boolean): Family[] => [
  ...STYLES.map((style) => ({ style, economy: null })),
  ...(hasEconomy
    ? ECONOMY_GROUPS.flatMap((economy) => [
        { style: null, economy },
        ...STYLES.map((style) => ({ style, economy })),
      ])
    : []),
];

const EMPTY = new Float64Array();

export async function searchEdge(
  data: EdgeData,
  rules: EdgeRules,
  breathe: () => Promise<unknown> = () => Promise.resolve(),
): Promise<EdgeResult> {
  const total = data.times.length;
  const split = Math.floor(total * (1 - rules.unseenPercent / 100));
  const longest = Math.max(...HORIZON_MINUTES) * 60_000;
  const stepMinutes = data.stepMs / 60_000;
  const horizons = [
    ...new Set(
      HORIZON_MINUTES.map((minutes) =>
        Math.max(1, Math.round((minutes * 60_000) / data.stepMs)),
      ),
    ),
  ];
  const seen = [0, split] as const;
  const unseen = [split + Math.ceil(longest / data.stepMs), total] as const;
  const hasEconomy = [...data.economy.values()].some((values) =>
    values.some((value) => value !== 0),
  );
  const plan = families(hasEconomy);
  const trials = plan.length * QUANTILES.length * horizons.length;
  const requiredTStat = Math.max(
    rules.minTStat,
    Math.sqrt(2 * Math.log(trials)),
  );
  const base = { trials, requiredTStat, stepMinutes };
  if (split < 5000 || unseen[1] - unseen[0] < 2000)
    return { status: 'short_history', ...base, best: null };

  const scorer = (rule: Omit<EdgeRule, 'threshold' | 'horizonBars'>) => {
    const technical = rule.style ? data.styles.get(rule.style) : undefined;
    const economy = rule.economy ? data.economy.get(rule.economy) : undefined;
    return (index: number): number =>
      joinScores(
        rule,
        (technical ?? EMPTY)[index] ?? 0,
        (economy ?? EMPTY)[index] ?? 0,
      );
  };

  let best: { rule: EdgeRule; search: EdgeStats } | undefined;
  let bestPassed = false;
  for (const family of plan) {
    const raw = family.economy ? data.economy.get(family.economy) : undefined;
    const economyFloor =
      family.style && raw
        ? quantile((index) => raw[index] ?? 0, seen, QUANTILES[0])
        : 0;
    const score = scorer({ ...family, economyFloor });
    for (const share of QUANTILES) {
      const threshold = quantile(score, seen, share);
      if (!Number.isFinite(threshold)) continue;
      for (const horizonBars of horizons) {
        const rule = { ...family, economyFloor, threshold, horizonBars };
        const search = statsOf(data, score, seen, rule, rules.periods);
        if (search.cases < rules.minCases) continue;
        const passed =
          search.tStat >= requiredTStat &&
          search.goodPeriods >= rules.minGoodPeriods;
        const better =
          !best ||
          (passed && !bestPassed) ||
          (passed === bestPassed && search.tStat > best.search.tStat);
        if (!better) continue;
        best = { rule, search };
        bestPassed = passed;
      }
    }
    await breathe();
  }
  if (!best) return { status: 'none', ...base, best: null };
  if (!bestPassed)
    return { status: 'none', ...base, best: { ...best, unseen: null } };
  const check = statsOf(
    data,
    scorer(best.rule),
    unseen,
    best.rule,
    UNSEEN_PERIODS,
  );
  const holds =
    check.cases >= rules.minUnseenCases &&
    check.averageMove > 0 &&
    check.tStat >= rules.minTStat &&
    check.goodPeriods >= UNSEEN_PERIODS - 1;
  return {
    status: holds ? 'found' : 'failed_unseen',
    ...base,
    best: { ...best, unseen: check },
  };
}
