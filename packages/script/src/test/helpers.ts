import { analyze, hasErrors } from '../compile';
import { run, type RunOptions, type RunResult } from '../runtime/run';
import type { Output, SeriesOutput } from '../runtime/outputs';
import type { Candle } from '../runtime/value';

const makeCandles = (closes: readonly number[], spread = 1): Candle[] =>
  closes.map((close, index) => ({
    time: Date.UTC(2026, 0, 1) + index * 60_000,
    open: close - spread / 2,
    high: close + spread,
    low: close - spread,
    close,
    volume: 100 + index,
  }));

export const execute = (
  source: string,
  closes: readonly number[],
  options: RunOptions = {},
  spread = 1,
): RunResult => {
  const analysis = analyze(source);
  const errors = analysis.diagnostics.filter(
    (item) => item.severity === 'error',
  );
  if (errors.length > 0) {
    throw new Error(
      errors.map((item) => `${item.code}: ${item.message}`).join('\n'),
    );
  }
  return run(analysis, makeCandles(closes, spread), options);
};

export const diagnose = (source: string): string[] =>
  analyze(source).diagnostics.map((item) => `${item.severity}:${item.code}`);

export const failing = (source: string): boolean => hasErrors(analyze(source));

export const seriesOf = (
  outputs: readonly Output[],
  index = 0,
): SeriesOutput => {
  const found = outputs.filter(
    (item): item is SeriesOutput => item.kind === 'series',
  )[index];
  if (!found) throw new Error('no series output');
  return found;
};

export const values = (output: SeriesOutput): (number | null)[] =>
  output.values.map((value) =>
    Number.isNaN(value) ? null : Number(value.toFixed(6)),
  );
