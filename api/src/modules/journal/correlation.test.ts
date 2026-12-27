import { describe, expect, it } from 'vitest';

import { correlation } from './correlation';

const walk = (moves: readonly number[]) => {
  let close = 100;
  return moves.map((move, day) => {
    close *= 1 + move;
    return { day, close };
  });
};
const moves = Array.from({ length: 30 }, (_, day) => Math.sin(day * 7) / 50);

describe('correlation of daily moves', () => {
  it('is 1 for the same moves and negative for opposite ones', () => {
    expect(correlation(walk(moves), walk(moves))).toBeCloseTo(1);
    expect(
      correlation(walk(moves), walk(moves.map((move) => -move))),
    ).toBeLessThan(-0.99);
  });

  it('refuses to conclude on too few days', () => {
    expect(
      correlation(walk(moves.slice(0, 10)), walk(moves.slice(0, 10))),
    ).toBeNull();
  });
});
