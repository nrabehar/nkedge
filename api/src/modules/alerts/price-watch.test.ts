import { describe, expect, it } from 'vitest';

import { barTimeOf } from './bar-clock';
import {
  readPriceState,
  startPriceState,
  unseenFrom,
  watchCloses,
  watchPrice,
  type PriceSpan,
  type PriceState,
} from './price-watch';

const MINUTE = 60_000;
const T0 = 1_800_000_000_000 - (1_800_000_000_000 % (5 * MINUTE));

const span = (
  from: number,
  to: number,
  low: number,
  high: number,
  close: number,
): PriceSpan => ({ from: T0 + from, to: T0 + to, low, high, close });

const tick = (at: number, price: number): PriceSpan =>
  span(at, at, price, price, price);

const up = { level: 105, direction: 'up' } as const;
const both = { level: 105, direction: 'crossing' } as const;

const run = (
  spans: readonly PriceSpan[],
  state: PriceState = startPriceState(T0),
  condition: Parameters<typeof watchPrice>[0] = up,
  trigger: Parameters<typeof watchPrice>[1] = 'always',
) => watchPrice(condition, trigger, 5 * MINUTE, spans, state);

describe('price crossing', () => {
  it('fires when live prices go through the level', () => {
    const { fire, state } = run([tick(1000, 104), tick(2000, 105.5)]);
    expect(fire).toEqual({ at: T0 + 2000, price: 105.5, direction: 'up' });
    expect(run([tick(3000, 106)], state).fire).toBeUndefined();
  });

  it('sees a spike between two polls', () => {
    const first = run([tick(1000, 104)]).state;
    expect(run([span(1100, 2000, 103, 106, 104)], first).fire).toBeDefined();
  });

  it('does not count the same spike twice when its candle arrives later', () => {
    const first = run([
      tick(1000, 104),
      span(1100, 2000, 103, 106, 104),
      span(2100, 59_000, 103, 104, 104),
    ]);
    expect(first.fire).toBeDefined();
    const candle = span(0, MINUTE, 103, 106, 104);
    expect(run([candle], first.state).fire).toBeUndefined();
  });

  it('ignores what happened before the alert was created', () => {
    const created = startPriceState(T0 + 30_000);
    const { fire } = run(
      [tick(31_000, 104), span(0, MINUTE, 100, 109, 104)],
      created,
    );
    expect(fire).toBeUndefined();
  });

  it('catches a crossing that happened while the worker was stopped', () => {
    const before = run([tick(1000, 104)]).state;
    const stored = readPriceState(JSON.parse(JSON.stringify(before)), 0);
    const { fire } = run(
      [
        span(0, 5 * MINUTE, 103, 104, 104),
        span(5 * MINUTE, 10 * MINUTE, 103, 107, 104),
      ],
      stored,
    );
    expect(fire?.at).toBe(T0 + 10 * MINUTE);
  });

  it('checks the hole left by an outage once the candle arrives', () => {
    const before = run([
      tick(MINUTE - 2000, 104),
      tick(MINUTE + 1000, 104),
    ]).state;
    const back = run([tick(3 * MINUTE + 10_000, 104)], before);
    expect(back.fire).toBeUndefined();
    expect(unseenFrom(back.state)).toBe(T0 + MINUTE + 1000);
    const late = run(
      [
        span(MINUTE, 2 * MINUTE, 103, 104, 104),
        span(2 * MINUTE, 3 * MINUTE, 103, 106, 104),
        span(3 * MINUTE, 4 * MINUTE, 103, 104, 104),
      ],
      back.state,
    );
    expect(late.fire?.direction).toBe('up');
    expect(late.state.gap).toBeNull();
    expect(late.state.last).toBe(104);
  });

  it('fires both ways and only once when asked', () => {
    const path = [tick(1000, 104), tick(2000, 106), tick(3000, 104)];
    expect(run(path, undefined, both).fire?.direction).toBe('down');
    expect(run(path, undefined, both, 'once').fire?.direction).toBe('up');
    expect(
      run(path, undefined, { level: 105, direction: 'down' }).fire?.at,
    ).toBe(T0 + 3000);
  });

  it('fires at most once in each bar', () => {
    const first = run(
      [tick(1000, 104), tick(2000, 106), tick(3000, 104)],
      undefined,
      up,
      'perBar',
    );
    expect(first.fire).toBeDefined();
    const again = run([tick(4000, 106)], first.state, up, 'perBar');
    expect(again.fire).toBeUndefined();
    const next = run(
      [tick(5 * MINUTE + 1, 104), tick(5 * MINUTE + 2, 106)],
      again.state,
      up,
      'perBar',
    );
    expect(next.fire).toBeDefined();
  });
});

describe('price above a level', () => {
  const above = { level: 105, direction: 'above' } as const;

  it('fires at once when it is already true, then only after coming back', () => {
    const first = run([tick(1000, 106)], undefined, above);
    expect(first.fire).toBeDefined();
    const stays = run([tick(2000, 107)], first.state, above);
    expect(stays.fire).toBeUndefined();
    const leaves = run([tick(3000, 104)], stays.state, above);
    expect(run([tick(4000, 106)], leaves.state, above).fire).toBeDefined();
  });

  it('repeats in every bar while it stays true', () => {
    const first = run([tick(1000, 106)], undefined, above, 'perBar');
    expect(
      run([tick(2000, 106)], first.state, above, 'perBar').fire,
    ).toBeUndefined();
    expect(
      run([tick(5 * MINUTE, 106)], first.state, above, 'perBar').fire,
    ).toBeDefined();
  });
});

describe('closed bars', () => {
  const bar = (index: number, close: number) => ({
    barTime: T0 + index * 5 * MINUTE,
    end: T0 + (index + 1) * 5 * MINUTE,
    close,
  });

  it('compares closes only, starting from the bar before the alert', () => {
    const start = startPriceState(T0 + 5 * MINUTE + 1);
    const first = watchCloses(up, [bar(0, 104)], start);
    expect(first.fire).toBeUndefined();
    const next = watchCloses(up, [bar(0, 104), bar(1, 106)], first.state);
    expect(next.fire).toMatchObject({ price: 106, direction: 'up' });
    expect(
      watchCloses(up, [bar(0, 104), bar(1, 106)], next.state).fire,
    ).toBeUndefined();
  });
});

it('starts weekly bars on Monday', () => {
  const at = Date.parse('2026-12-27T10:00:00Z');
  expect(new Date(barTimeOf(at, 7 * 86_400_000)).toISOString()).toBe(
    '2026-12-21T00:00:00.000Z',
  );
});
