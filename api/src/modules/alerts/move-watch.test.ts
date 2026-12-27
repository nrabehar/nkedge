import { expect, it } from 'vitest';

import { readMoveState, watchMove } from './move-watch';

const condition = { percent: 2, minutes: 60, direction: 'either' } as const;
const HOUR = 3_600_000;

it('measures the move from the best price of the window', () => {
  const { fire } = watchMove(
    condition,
    { high: 103, low: 100, last: 102.5, at: 0 },
    readMoveState({}),
  );
  expect(fire).toEqual({ percent: expect.closeTo(2.5, 6), direction: 'up' });
  expect(
    watchMove(
      condition,
      { high: 103, low: 99.5, last: 100, at: 0 },
      readMoveState({}),
    ).fire?.direction,
  ).toBe('down');
  expect(
    watchMove(
      { ...condition, direction: 'up' },
      { high: 103, low: 99.5, last: 100, at: 0 },
      readMoveState({}),
    ).fire,
  ).toBeUndefined();
});

it('does not repeat itself inside the same window', () => {
  const window = { high: 103, low: 100, last: 102.5, at: 0 };
  const first = watchMove(condition, window, readMoveState({}));
  const again = watchMove(condition, { ...window, at: 1000 }, first.state);
  expect(again.fire).toBeUndefined();
  const calm = watchMove(
    condition,
    { high: 103, low: 101, last: 101.5, at: 2000 },
    again.state,
  );
  expect(calm.state.inside).toBe(false);
  expect(
    watchMove(condition, { ...window, at: 3000 }, calm.state).fire,
  ).toBeUndefined();
  expect(
    watchMove(condition, { ...window, at: HOUR }, calm.state).fire,
  ).toBeDefined();
});
