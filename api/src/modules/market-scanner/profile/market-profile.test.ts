import { describe, expect, it } from 'vitest';

import { DAY_MS, HOUR_MS, type PriceBar } from '../snapshot/price-bar';
import { hourOfWeek, monthHabits, openHoursOf } from './market-profile';
import { tradingClock } from './trading-state';

const MONDAY = Date.UTC(2026, 5, 1);
const bar = (time: number): PriceBar => ({
  time,
  open: 1,
  high: 1,
  low: 1,
  close: 1,
});

const weekdays = Array.from({ length: 10 * 7 * 24 }, (_, hour) =>
  bar(MONDAY + hour * HOUR_MS),
).filter((item) => hourOfWeek(item.time) < 5 * 24);

describe('trading hours', () => {
  it('starts the week on Monday', () => {
    expect(hourOfWeek(MONDAY)).toBe(0);
    expect(hourOfWeek(MONDAY - HOUR_MS)).toBe(167);
  });

  it('learns the hours a market trades', () => {
    const open = openHoursOf(weekdays);
    expect(open).toHaveLength(120);
    expect(open.at(-1)).toBe(119);
  });

  it('tells closed from late', () => {
    const open = openHoursOf(weekdays);
    const saturday = MONDAY + 75 * DAY_MS;
    const closed = tradingClock(saturday, saturday - DAY_MS, open, 45);
    expect(closed.state).toBe('closed');
    expect(closed.opensAt).toBe(new Date(saturday + 2 * DAY_MS).toISOString());
    const tuesday = MONDAY + 71 * DAY_MS;
    expect(tradingClock(tuesday, tuesday - HOUR_MS * 2, open, 45).state).toBe(
      'late',
    );
    expect(tradingClock(tuesday, tuesday - 60_000, open, 45).state).toBe(
      'open',
    );
  });
});

describe('monthHabits', () => {
  const closes = (years: number, grow: (month: number) => number) => {
    let close = 100;
    return Array.from({ length: years * 12 }, (_, index) => {
      close *= 1 + grow(index % 12);
      return { time: Date.UTC(2010, index, 28), close };
    });
  };

  it('counts complete months only', () => {
    const habits = monthHabits(
      closes(3, () => 0.01),
      Date.UTC(2012, 11, 29),
    );
    expect(habits[11]?.years).toBe(2);
    expect(habits[0]?.years).toBe(2);
    expect(habits[1]?.years).toBe(3);
  });

  it('calls a month clear only when luck is unlikely', () => {
    const habits = monthHabits(
      closes(16, (month) => (month === 3 ? 0.02 : 0.01)),
      Date.UTC(2030, 0, 1),
    );
    expect(habits[3]?.clear).toBe(true);
    expect(
      monthHabits(
        closes(6, () => 0.01),
        Date.UTC(2030, 0, 1),
      )[3]?.clear,
    ).toBe(false);
  });
});
