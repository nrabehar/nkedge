import { describe, expect, it } from 'vitest';

import { toPythonStyle } from '../convert';
import { analyze } from '../compile';
import { execute } from './helpers';

const SOURCE =
  'indicator "T"\ntrace when close > 2 as "Big" { message: "close is high", level: "warn" }\ntrace when close == 1 as "Start"';

describe('trace', () => {
  it('records a line for every bar where the condition holds', () => {
    const result = execute(SOURCE, [1, 2, 3, 4]);
    expect(result.traces).toEqual([
      { bar: 0, title: 'Start', message: 'Start', level: 'info' },
      { bar: 2, title: 'Big', message: 'close is high', level: 'warn' },
      { bar: 3, title: 'Big', message: 'close is high', level: 'warn' },
    ]);
  });

  it('is not recorded for the muted runs of a live bar', () => {
    const START = Date.UTC(2026, 0, 1);
    const result = execute(SOURCE, [1, 2, 3, 4], {
      executions: { [START + 3 * 60_000]: 3 },
    });
    expect(result.traces).toHaveLength(3);
  });

  it('survives the Python style round trip', () => {
    const python = toPythonStyle(SOURCE);
    expect(analyze(python).diagnostics).toEqual([]);
  });
});
