import { describe, expect, it } from 'vitest';

import type { ChartCandle } from './chart.types';
import { aggregateBySession } from './session-bars';
import type { SessionBar } from './session-bars';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const at = (iso: string): number => Date.parse(iso);

const hourly = (from: string, to: string): ChartCandle[] => {
  const candles: ChartCandle[] = [];
  for (let time = at(from); time < at(to); time += HOUR) {
    candles.push({
      time,
      open: time / HOUR,
      high: time / HOUR + 2,
      low: time / HOUR - 2,
      close: time / HOUR + 1,
      volume: 10,
    });
  }
  return candles;
};

const starts = (candles: readonly { time: number }[]): string[] =>
  candles.map((candle) => new Date(candle.time).toISOString().slice(5, 16));

const lead = hourly('2026-12-15T12:00:00Z', '2026-12-15T13:00:00Z');

const sessions = (
  candles: readonly ChartCandle[],
  targetMs: number,
): SessionBar[] =>
  aggregateBySession([...lead, ...candles], HOUR, targetMs).slice(1);

const goldWeek = (): ChartCandle[] => [
  ...hourly('2026-12-20T23:00:00Z', '2026-12-21T22:00:00Z'),
  ...hourly('2026-12-21T23:00:00Z', '2026-12-22T22:00:00Z'),
  ...hourly('2026-12-22T23:00:00Z', '2026-12-23T22:00:00Z'),
];

const MINUTE = 60_000;

const minutes = (from: string, to: string): ChartCandle[] => {
  const candles: ChartCandle[] = [];
  for (let time = at(from); time < at(to); time += MINUTE) {
    candles.push({
      time,
      open: 1,
      high: 2,
      low: 0,
      close: 1,
      volume: 1,
    });
  }
  return candles;
};

describe('aggregateBySession', () => {
  it('starts every 4h bar at the session open and cuts it at the close', () => {
    const bars = sessions(goldWeek(), 4 * HOUR);
    expect(starts(bars.slice(0, 7))).toEqual([
      '12-20T23:00',
      '12-21T03:00',
      '12-21T07:00',
      '12-21T11:00',
      '12-21T15:00',
      '12-21T19:00',
      '12-21T23:00',
    ]);
    expect(bars[5]?.end).toBe(at('2026-12-21T22:00:00Z'));
    expect(bars[4]?.end).toBe(at('2026-12-21T19:00:00Z'));
  });

  it('aggregates the prices of the covered candles', () => {
    const [first] = sessions(goldWeek(), 4 * HOUR);
    const base = hourly('2026-12-20T23:00:00Z', '2026-12-21T03:00:00Z');
    expect(first).toMatchObject({
      open: base[0]?.open,
      close: base[3]?.close,
      high: base[3]?.high,
      low: base[0]?.low,
      volume: 40,
    });
  });

  it('builds one daily bar per session starting at the open', () => {
    const bars = sessions(goldWeek(), DAY);
    expect(starts(bars)).toEqual(['12-20T23:00', '12-21T23:00', '12-22T23:00']);
  });

  it('leaves no bar over the weekend gap', () => {
    const friday = hourly('2026-12-25T23:00:00Z', '2026-12-26T22:00:00Z');
    const monday = hourly('2026-12-27T23:00:00Z', '2026-12-28T05:00:00Z');
    const bars = sessions([...friday, ...monday], 4 * HOUR);
    expect(starts(bars.slice(-3))).toEqual([
      '12-26T19:00',
      '12-27T23:00',
      '12-28T03:00',
    ]);
  });

  it('keeps a continuous market on the clock grid with weeks starting on Monday', () => {
    const candles = hourly('2026-12-20T05:00:00Z', '2026-12-23T00:00:00Z');
    expect(
      starts(aggregateBySession(candles, HOUR, 4 * HOUR).slice(0, 3)),
    ).toEqual(['12-20T04:00', '12-20T08:00', '12-20T12:00']);
    expect(starts(aggregateBySession(candles, HOUR, 7 * DAY))).toEqual([
      '12-14T00:00',
      '12-21T00:00',
    ]);
  });

  it('follows an exchange that opens at half past nine', () => {
    const days = ['2026-12-21', '2026-12-22'].flatMap((day) =>
      hourly(`${day}T09:30:00Z`, `${day}T16:30:00Z`),
    );
    const bars = sessions(days, 4 * HOUR);
    expect(starts(bars)).toEqual([
      '12-21T09:30',
      '12-21T13:30',
      '12-22T09:30',
      '12-22T13:30',
    ]);
    expect(bars[1]?.end).toBe(at('2026-12-21T16:30:00Z'));
  });

  it('merges a week of sessions into one weekly bar', () => {
    const week = [
      ...hourly('2026-12-21T09:30:00Z', '2026-12-21T16:30:00Z'),
      ...hourly('2026-12-22T09:30:00Z', '2026-12-22T16:30:00Z'),
      ...hourly('2026-12-28T09:30:00Z', '2026-12-28T16:30:00Z'),
    ];
    const bars = sessions(week, 7 * DAY);
    expect(starts(bars)).toEqual(['12-21T09:30', '12-28T09:30']);
    expect(bars[0]?.volume).toBe(140);
  });

  it('opens hourly bars on the half hour of an exchange opening at 09:30', () => {
    const bars = aggregateBySession(
      [...lead, ...minutes('2026-12-21T09:30:00Z', '2026-12-21T12:00:00Z')],
      MINUTE,
      HOUR,
    ).slice(1);
    expect(starts(bars)).toEqual(['12-21T09:30', '12-21T10:30', '12-21T11:30']);
    expect(bars[2]?.end).toBe(at('2026-12-21T12:30:00Z'));
  });

  it('ignores short holes in minute data but cuts on a closure of an hour', () => {
    const data = [
      ...minutes('2026-12-21T09:00:00Z', '2026-12-21T09:20:00Z'),
      ...minutes('2026-12-21T09:23:00Z', '2026-12-21T10:30:00Z'),
      ...minutes('2026-12-21T11:30:00Z', '2026-12-21T12:00:00Z'),
    ];
    const bars = aggregateBySession(
      [...lead, ...data],
      MINUTE,
      5 * MINUTE,
    ).slice(1);
    expect(starts(bars).slice(0, 5)).toEqual([
      '12-21T09:00',
      '12-21T09:05',
      '12-21T09:10',
      '12-21T09:15',
      '12-21T09:20',
    ]);
    expect(starts(bars).at(-6)).toBe('12-21T11:30');
  });
});
