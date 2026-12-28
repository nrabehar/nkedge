import { expect, it } from 'vitest';

import { freshEvents } from './indicator-events';

const times = [100, 200, 300];

it('stays silent about bars closed before the first look', () => {
  const { fresh, state } = freshEvents([{ bar: 0, text: 'old' }], times, 200, {
    seen: 200,
    told: [],
  });
  expect(fresh).toEqual([]);
  expect(state.seen).toBe(200);
});

it('tells an event of the open bar once, also after a restart', () => {
  const events = [{ bar: 2, text: 'cross' }];
  const first = freshEvents(events, times, 200, { seen: 200, told: [] });
  expect(first.fresh).toEqual([{ at: 300, text: 'cross' }]);
  const second = freshEvents(events, times, 200, first.state);
  expect(second.fresh).toEqual([]);
  const closed = freshEvents(events, times, 300, second.state);
  expect(closed.fresh).toEqual([]);
  expect(closed.state).toEqual({ seen: 300, told: [] });
});
