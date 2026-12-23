import { describe, expect, it } from 'vitest';

import {
  EMPTY_TAPE,
  recordQuote,
  secondCandle,
  tickCandle,
  type TickTape,
} from './tick-tape';

const feed = (quotes: { time: number; bid: number; ask: number }[]) => {
  let tape: TickTape = EMPTY_TAPE;
  const ticks: number[] = [];
  const closed: number[] = [];
  for (const quote of quotes) {
    const step = recordQuote(tape, quote);
    tape = step.tape;
    ticks.push(step.tick.time);
    if (step.closed) closed.push(step.closed.time);
  }
  return { tape, ticks, closed };
};

describe('recordQuote', () => {
  it('keeps every tick on its own millisecond so none overwrites another', () => {
    const { ticks } = feed([
      { time: 5000, bid: 1, ask: 2 },
      { time: 5000, bid: 1.1, ask: 2.1 },
      { time: 4999, bid: 1.2, ask: 2.2 },
      { time: 5010, bid: 1.3, ask: 2.3 },
    ]);
    expect(ticks).toEqual([5000, 5001, 5002, 5010]);
  });

  it('builds one-second bars and closes a bar when the next second starts', () => {
    const { tape, closed } = feed([
      { time: 1200, bid: 10, ask: 11 },
      { time: 1500, bid: 12, ask: 13 },
      { time: 1900, bid: 9, ask: 10 },
      { time: 3100, bid: 8, ask: 9 },
    ]);
    expect(closed).toEqual([1000]);
    expect(tape.second).toEqual({
      time: 3000,
      bid: { open: 8, high: 8, low: 8, close: 8 },
      ask: { open: 9, high: 9, low: 9, close: 9 },
      ticks: 1,
    });
  });

  it('carries the full range and tick count of a second', () => {
    let tape: TickTape = EMPTY_TAPE;
    for (const quote of [
      { time: 1200, bid: 10, ask: 11 },
      { time: 1500, bid: 12, ask: 13 },
      { time: 1900, bid: 9, ask: 10 },
    ]) {
      tape = recordQuote(tape, quote).tape;
    }
    const second = tape.second;
    expect(second && secondCandle(second)).toEqual({
      time: new Date(1000),
      bid: { open: '10', high: '12', low: '9', close: '9' },
      ask: { open: '11', high: '13', low: '10', close: '10' },
      volume: 3,
    });
  });
});

describe('tickCandle', () => {
  it('stores a tick as a flat bar of volume one', () => {
    expect(tickCandle({ time: 7, bid: 1.5, ask: 1.6 })).toEqual({
      time: new Date(7),
      bid: { open: '1.5', high: '1.5', low: '1.5', close: '1.5' },
      ask: { open: '1.6', high: '1.6', low: '1.6', close: '1.6' },
      volume: 1,
    });
  });
});
