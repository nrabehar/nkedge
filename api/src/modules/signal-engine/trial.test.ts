import { describe, expect, it } from 'vitest';

import { DEFAULT_SIGNAL_SETTINGS } from './signal-settings';
import { trialOutcome } from './trial';

const cycle = (count: number, values: readonly number[]): number[] =>
  Array.from(
    { length: count },
    (_, index) => values[index % values.length] ?? 0,
  );

const judge = (results: readonly number[], trials = 4) =>
  trialOutcome(results, trials, DEFAULT_SIGNAL_SETTINGS);

describe('trialOutcome', () => {
  it('waits for a full window of new results', () => {
    expect(judge(cycle(29, [1, 1.2]))).toBe('continues');
  });

  it('proves a clear edge and drops a losing one', () => {
    expect(judge(cycle(30, [1, 1.2, -0.2]))).toBe('proven');
    expect(judge(cycle(30, [0.5, -1]))).toBe('lost');
  });

  it('does not mistake a mildly good window for proof', () => {
    expect(judge(cycle(30, [1.4, -1]))).toBe('continues');
  });

  it('asks for more when more markets are on trial', () => {
    const results = cycle(30, [1.45, 1.45, -1]);
    expect(judge(results, 1)).toBe('proven');
    expect(judge(results, 400)).toBe('continues');
  });

  it('only judges complete windows', () => {
    const good = cycle(30, [1.4, -1]);
    expect(judge([...good, ...cycle(20, [-5])])).toBe('continues');
  });
});
