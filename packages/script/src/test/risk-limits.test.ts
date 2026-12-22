import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { backtest } from '../backtest';
import type { Candle } from '../runtime/value';

type Row = [open: number, high: number, low: number, close: number];

const START = Date.UTC(2026, 0, 5);
const SIX_HOURS = 6 * 3_600_000;

const candlesOf = (rows: readonly Row[]): Candle[] =>
  rows.map(([open, high, low, close], index) => ({
    time: START + index * SIX_HOURS,
    open,
    high,
    low,
    close,
    volume: 100,
  }));

const flat = (count: number, price = 100): Row[] =>
  Array.from({ length: count }, () => [price, price + 1, price - 1, price]);

const run = (settings: string, body: string, rows: readonly Row[]) => {
  const analysis = analyze(`strategy "S" { ${settings} }\n${body}`);
  const errors = analysis.diagnostics.filter(
    (item) => item.severity === 'error',
  );
  if (errors.length > 0)
    throw new Error(errors.map((item) => item.message).join('\n'));
  const { backtest: result, run: outcome } = backtest(
    analysis,
    candlesOf(rows),
    {},
  );
  expect(outcome.error).toBeUndefined();
  return result;
};

const UNITS = 'sizing: "units", size: 10, capital: 1000';

describe('risk limits', () => {
  it('only trades the allowed direction', () => {
    const body = 'enter long when close > 0';
    expect(
      run(`${UNITS}, allow: short`, body, flat(5)).openTrades,
    ).toHaveLength(0);
    expect(run(UNITS, body, flat(5)).openTrades).toHaveLength(1);
  });

  it('halts for good once the drawdown limit is hit', () => {
    const rows: Row[] = [...flat(3), [100, 100, 50, 50], ...flat(4, 50)];
    const result = run(
      `${UNITS}, maxDrawdown: 20`,
      'enter long when close > 0',
      rows,
    );
    expect(result.trades.map((trade) => trade.exitReason)).toEqual(['halt']);
    expect(result.openTrades).toHaveLength(0);
  });

  it('caps the entries of one day', () => {
    const body =
      'enter long when barIndex % 2 == 0\nexit long when barIndex % 2 == 1';
    const free = run(UNITS, body, flat(8));
    const capped = run(`${UNITS}, maxDailyOrders: 1`, body, flat(8));
    expect(free.trades.length + free.openTrades.length).toBe(4);
    expect(capped.trades.length + capped.openTrades.length).toBe(2);
  });

  it('liquidates when the equity falls under the maintenance margin', () => {
    const rows: Row[] = [...flat(3), [100, 100, 94, 94], ...flat(2, 94)];
    const result = run(
      'sizing: "percent", size: 1000, capital: 1000, leverage: 10, maintenance: 5',
      'enter long when close > 0',
      rows,
    );
    expect(result.trades[0]?.exitReason).toBe('margin');
  });
});
