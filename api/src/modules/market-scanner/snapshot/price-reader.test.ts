import { describe, expect, it } from 'vitest';

import { latestOf } from './price-reader.service';

const at = (hours: number, minutes = 0) =>
  Date.UTC(2026, 11, 24, hours, minutes);
const row = (resolution: string, time: number, close: number) => ({
  instrumentId: 'gold',
  resolution,
  at: time,
  close,
});

describe('latestOf', () => {
  it('uses the series that started last', () => {
    expect(
      latestOf([
        row('D1', at(0), 1),
        row('M15', at(18, 30), 2),
        row('H1', at(18), 3),
      ]),
    ).toEqual([
      {
        instrumentId: 'gold',
        price: 2,
        asOf: at(18, 45),
        fine: { resolution: 'M15', stepMs: 900_000 },
      },
    ]);
  });

  it('ignores a finer series that stopped long ago', () => {
    const [latest] = latestOf([
      row('M5', at(0) - 30 * 86_400_000, 1),
      row('M15', at(18, 30), 2),
      row('S1', at(23), 9),
    ]);
    expect(latest?.price).toBe(2);
  });
});
