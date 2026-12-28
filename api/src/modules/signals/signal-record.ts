import type { RecordSlice, SignalRecordView } from './signals.types';

export interface ClosedSignal {
  exitAt: Date;
  resultPercent: number;
  side: string;
  late: boolean;
  held: boolean;
  resolution: string;
  model: { id: string; name: string };
  market: { id: string; symbol: string };
}

const CURVE_POINTS = 120;

const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

const factorOf = (results: readonly number[]): number | null => {
  const gains = sum(results.filter((value) => value > 0));
  const losses = -sum(results.filter((value) => value < 0));
  if (losses === 0) return gains > 0 ? null : 0;
  return gains / losses;
};

const totalsOf = (results: readonly number[]) => ({
  closed: results.length,
  wins: results.filter((value) => value > 0).length,
  netPercent: sum(results),
  profitFactor: factorOf(results),
});

const sliceBy = (
  signals: readonly ClosedSignal[],
  keyOf: (signal: ClosedSignal) => { key: string; label: string },
): RecordSlice[] => {
  const groups = new Map<string, { label: string; results: number[] }>();
  for (const signal of signals) {
    const { key, label } = keyOf(signal);
    const group = groups.get(key) ?? { label, results: [] };
    group.results.push(signal.resultPercent);
    groups.set(key, group);
  }
  return [...groups]
    .map(([key, { label, results }]) => ({ key, label, ...totalsOf(results) }))
    .toSorted((a, b) => b.closed - a.closed || a.label.localeCompare(b.label));
};

const runningTotal = (signals: readonly ClosedSignal[]) => {
  let total = 0;
  return signals.map((signal) => {
    total += signal.resultPercent;
    return { time: signal.exitAt.getTime(), percent: total };
  });
};

const thinned = <Point>(points: readonly Point[], limit: number): Point[] => {
  if (points.length <= limit) return [...points];
  const step = (points.length - 1) / (limit - 1);
  const picked = new Set(
    Array.from({ length: limit }, (_, index) => Math.round(index * step)),
  );
  return points.filter((_, index) => picked.has(index));
};

const worstDrop = (points: readonly { percent: number }[]): number => {
  let peak = 0;
  let worst = 0;
  for (const { percent } of points) {
    peak = Math.max(peak, percent);
    worst = Math.max(worst, peak - percent);
  }
  return worst;
};

export const buildRecord = (
  closed: readonly ClosedSignal[],
  open: number,
): SignalRecordView => {
  const ordered = closed.toSorted(
    (a, b) => a.exitAt.getTime() - b.exitAt.getTime(),
  );
  const held = ordered.filter((signal) => signal.held);
  const late = ordered.filter((signal) => !signal.held && signal.late);
  const counted = ordered.filter((signal) => !signal.held && !signal.late);
  const points = runningTotal(counted);
  const totals = totalsOf(counted.map((signal) => signal.resultPercent));
  return {
    ...totals,
    open,
    averagePercent:
      counted.length === 0 ? 0 : totals.netPercent / counted.length,
    worstDropPercent: worstDrop(points),
    from: counted[0]?.exitAt.toISOString() ?? null,
    to: counted.at(-1)?.exitAt.toISOString() ?? null,
    curve: thinned(points, CURVE_POINTS),
    held: totalsOf(held.map((signal) => signal.resultPercent)),
    late: totalsOf(late.map((signal) => signal.resultPercent)),
    markets: sliceBy(counted, ({ market }) => ({
      key: market.id,
      label: market.symbol,
    })),
    strategies: sliceBy(counted, ({ model }) => ({
      key: model.id,
      label: model.name,
    })),
    resolutions: sliceBy(counted, ({ resolution }) => ({
      key: resolution,
      label: resolution,
    })),
    sides: sliceBy(counted, ({ side }) => ({ key: side, label: side })),
  };
};
