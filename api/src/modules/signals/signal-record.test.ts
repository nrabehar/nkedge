import { describe, expect, it } from 'vitest';

import { buildRecord, type ClosedSignal } from './signal-record';

const closed = (
  day: number,
  resultPercent: number,
  patch: Partial<ClosedSignal> = {},
): ClosedSignal => ({
  exitAt: new Date(Date.UTC(2026, 0, day)),
  resultPercent,
  side: 'long',
  late: false,
  held: false,
  resolution: 'H1',
  model: { id: 'm', name: 'Model' },
  market: { id: 'gold', symbol: 'GOLD' },
  ...patch,
});

describe('buildRecord', () => {
  it('adds results in the order they closed', () => {
    const record = buildRecord([closed(3, -3), closed(1, 2), closed(2, 1)], 4);
    expect(record.curve.map((point) => point.percent)).toEqual([2, 3, 0]);
    expect(record).toMatchObject({
      closed: 3,
      wins: 2,
      netPercent: 0,
      profitFactor: 1,
      worstDropPercent: 3,
      open: 4,
    });
  });

  it('counts apart what nobody could follow', () => {
    const record = buildRecord(
      [
        closed(1, 1),
        closed(2, 5, { late: true }),
        closed(3, -4, { held: true }),
      ],
      0,
    );
    expect(record.closed).toBe(1);
    expect(record.late).toMatchObject({ closed: 1, netPercent: 5 });
    expect(record.held).toMatchObject({ closed: 1, netPercent: -4 });
  });

  it('splits by market with the busiest first', () => {
    const silver = { id: 'silver', symbol: 'SILVER' };
    const record = buildRecord(
      [closed(1, 1, { market: silver }), closed(2, -1), closed(3, 2)],
      0,
    );
    expect(
      record.markets.map((slice) => [slice.label, slice.netPercent]),
    ).toEqual([
      ['GOLD', 1],
      ['SILVER', 1],
    ]);
  });

  it('is empty before anything closes', () => {
    expect(buildRecord([], 0)).toMatchObject({
      closed: 0,
      from: null,
      curve: [],
    });
  });
});
