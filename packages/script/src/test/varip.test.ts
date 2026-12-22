import { describe, expect, it } from 'vitest';

import { execute, seriesOf, values } from './helpers';

const closes = [1, 2, 3, 4];
const START = Date.UTC(2026, 0, 1);

const COUNT = 'indicator "T"\nlet varip n = 0 then n + 1\nshow n';
const PLAIN = 'indicator "T"\nlet n = 0 then n.prev + 1\nshow n';

describe('varip', () => {
  it('counts one execution per bar on history', () => {
    expect(values(seriesOf(execute(COUNT, closes).outputs, 0))).toEqual([
      0, 1, 2, 3,
    ]);
  });

  it('keeps counting when the live bar runs again', () => {
    const executions = { [START + 3 * 60_000]: 4 };
    expect(
      values(seriesOf(execute(COUNT, closes, { executions }).outputs, 0)),
    ).toEqual([0, 1, 2, 6]);
  });

  it('a plain series restarts from the previous bar on every run', () => {
    const executions = { [START + 3 * 60_000]: 4 };
    expect(
      values(seriesOf(execute(PLAIN, closes, { executions }).outputs, 0)),
    ).toEqual([0, 1, 2, 3]);
  });

  it('refuses varip without then', () => {
    expect(() =>
      execute('indicator "T"\nlet varip n = 0\nshow n', closes),
    ).toThrow(/S016/);
  });
});
