import { expect, it } from 'vitest';

import { nextBiasSide, readBiasSide } from './bias-side';

it('changes side only once the strength is reached', () => {
  expect(nextBiasSide(0.2, 0.15, 'none')).toBe('up');
  expect(nextBiasSide(0.14, 0.15, 'none')).toBe('none');
  expect(nextBiasSide(-0.2, 0.15, 'up')).toBe('down');
});

it('does not flicker around the strength', () => {
  expect(nextBiasSide(0.13, 0.15, 'up')).toBe('up');
  expect(nextBiasSide(0.1, 0.15, 'up')).toBe('none');
});

it('knows nothing before the first look', () => {
  expect(readBiasSide({ since: 1 })).toBeUndefined();
  expect(readBiasSide({ side: 'down' })).toBe('down');
});
