import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { backtest } from '../backtest';
import type { BacktestOptions } from '../backtest';
import type { Candle } from '../runtime/value';
import { diagnose } from './helpers';

type Row = [open: number, high: number, low: number, close: number];

const START = Date.UTC(2026, 0, 5);

const candlesOf = (rows: readonly Row[]): Candle[] =>
  rows.map(([open, high, low, close], index) => ({
    time: START + index * 86_400_000,
    open,
    high,
    low,
    close,
    volume: 100,
  }));

const flat = (count: number, price = 100): Row[] =>
  Array.from({ length: count }, () => [price, price + 1, price - 1, price]);

const HEADER = 'strategy "S" { sizing: "units", size: 1, capital: 1000 }\n';

const test = (
  body: string,
  rows: readonly Row[],
  options: BacktestOptions = {},
  header = HEADER,
) => {
  const analysis = analyze(header + body);
  const errors = analysis.diagnostics.filter(
    (item) => item.severity === 'error',
  );
  if (errors.length > 0)
    throw new Error(errors.map((item) => item.message).join('\n'));
  const { backtest: result, run } = backtest(
    analysis,
    candlesOf(rows),
    options,
  );
  expect(run.error).toBeUndefined();
  return result;
};

describe('strategy statements', () => {
  it('rejects orders outside a strategy', () => {
    expect(diagnose('indicator "T"\nenter long when close > open')).toContain(
      'error:S070',
    );
  });

  it('needs a side for enter', () => {
    expect(diagnose(`${HEADER}enter when close > open`)).toContain(
      'error:P005',
    );
  });

  it('accepts exits without a side', () => {
    expect(diagnose(`${HEADER}exit when close > open`)).toEqual([]);
  });

  it('reads the strategy properties from the header', () => {
    const analysis = analyze(
      'strategy "S" { capital: 5000, commission: 0.1, slippage: 2, size: 25, sizing: "cash", pyramiding: 3, leverage: 2, fill: "close" }\n',
    );
    expect(analysis.script.strategy).toEqual({
      capital: 5000,
      commission: 0.1,
      slippage: 2,
      size: 25,
      sizing: 'cash',
      pyramiding: 3,
      leverage: 2,
      fill: 'close',
    });
  });

  it('rejects an unknown sizing', () => {
    expect(diagnose('strategy "S" { sizing: "lots" }\n')).toContain(
      'error:S047',
    );
  });
});

describe('fills', () => {
  const rows: Row[] = [
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [102, 108, 101, 105],
    [106, 112, 105, 110],
    [111, 113, 109, 112],
    [113, 115, 112, 114],
  ];

  it('fills a signal at the next open, never on the signal bar', () => {
    const result = test(
      'enter long when barIndex == 1\nexit long when barIndex == 3',
      rows,
    );
    const [trade] = result.trades;
    expect(result.trades).toHaveLength(1);
    expect(trade?.entryBar).toBe(2);
    expect(trade?.entryPrice).toBe(102);
    expect(trade?.exitBar).toBe(4);
    expect(trade?.exitPrice).toBe(111);
    expect(trade?.pnl).toBe(9);
    expect(trade?.exitReason).toBe('signal');
  });

  it('can fill at the close of the signal bar', () => {
    const result = test(
      'enter long when barIndex == 1\nexit long when barIndex == 3',
      rows,
      {},
      'strategy "S" { sizing: "units", size: 1, capital: 1000, fill: "close" }\n',
    );
    expect(result.trades[0]?.entryBar).toBe(1);
    expect(result.trades[0]?.entryPrice).toBe(100);
    expect(result.trades[0]?.exitPrice).toBe(110);
  });

  it('keeps the position open and reports it', () => {
    const result = test('enter long when barIndex == 1', rows);
    expect(result.trades).toHaveLength(0);
    expect(result.openTrades).toHaveLength(1);
    expect(result.openTrades[0]?.unrealized).toBe(12);
    expect(result.metrics.risk.openProfit).toBe(12);
    expect(result.equity[result.equity.length - 1]).toBe(1012);
  });

  it('reports a signal given on the last bar as pending', () => {
    const result = test('enter long when isLast', rows);
    expect(result.trades).toHaveLength(0);
    expect(result.openTrades).toHaveLength(0);
    expect(result.pending).toHaveLength(1);
  });

  it('trades short positions', () => {
    const result = test(
      'enter short when barIndex == 1\nexit when barIndex == 3',
      rows,
    );
    expect(result.trades[0]?.side).toBe('short');
    expect(result.trades[0]?.pnl).toBe(-9);
  });
});

describe('stops and targets', () => {
  it('exits on the stop price inside a bar', () => {
    const rows: Row[] = [
      [100, 101, 99, 100],
      [100, 101, 99, 100],
      [100, 102, 94, 96],
      [96, 97, 95, 96],
    ];
    const result = test('enter long when barIndex == 0 { stop: 95 }', rows);
    expect(result.trades[0]).toMatchObject({
      entryBar: 1,
      exitBar: 2,
      exitPrice: 95,
      exitReason: 'stop',
      pnl: -5,
    });
  });

  it('fills a stop at the open when the market gaps through it', () => {
    const rows: Row[] = [
      [100, 101, 99, 100],
      [100, 101, 99, 100],
      [90, 92, 88, 91],
    ];
    const result = test('enter long when barIndex == 0 { stop: 95 }', rows);
    expect(result.trades[0]?.exitPrice).toBe(90);
  });

  it('exits on the target', () => {
    const rows: Row[] = [
      [100, 101, 99, 100],
      [100, 101, 99, 100],
      [101, 111, 100, 108],
    ];
    const result = test('enter long when barIndex == 0 { target: 110 }', rows);
    expect(result.trades[0]).toMatchObject({
      exitPrice: 110,
      exitReason: 'target',
      pnl: 10,
    });
  });

  it('follows the broker path when both levels sit inside one bar', () => {
    const closeToHigh: Row[] = [
      [100, 101, 99, 100],
      [100, 101, 99, 100],
      [100, 120, 90, 100],
    ];
    const first = test(
      'enter long when barIndex == 0 { stop: 95, target: 105 }',
      closeToHigh,
    );
    expect(first.trades[0]?.exitReason).toBe('stop');
    const rising: Row[] = [
      [100, 101, 99, 100],
      [100, 101, 99, 100],
      [100, 110, 80, 100],
    ];
    const second = test(
      'enter long when barIndex == 0 { stop: 95, target: 105 }',
      rising,
    );
    expect(second.trades[0]?.exitReason).toBe('target');
  });

  it('trails the stop behind the best price', () => {
    const rows: Row[] = [
      [100, 101, 99, 100],
      [100, 101, 99, 100],
      [100, 110, 100, 109],
      [109, 120, 108, 119],
      [119, 119, 110, 111],
    ];
    const result = test('enter long when barIndex == 0 { trail: 5 }', rows);
    expect(result.trades[0]).toMatchObject({
      exitBar: 4,
      exitPrice: 115,
      exitReason: 'trail',
    });
  });

  it('works for shorts', () => {
    const rows: Row[] = [
      [100, 101, 99, 100],
      [100, 101, 99, 100],
      [100, 106, 99, 104],
    ];
    const result = test('enter short when barIndex == 0 { stop: 105 }', rows);
    expect(result.trades[0]).toMatchObject({ exitPrice: 105, pnl: -5 });
  });
});

describe('costs and sizing', () => {
  const rows: Row[] = [...flat(2), [100, 111, 100, 110], ...flat(2, 110)];

  it('charges commission on both sides', () => {
    const result = test(
      'enter long when barIndex == 0\nexit long when barIndex == 2',
      rows,
      {},
      'strategy "S" { sizing: "units", size: 10, capital: 10000, commission: 0.1 }\n',
    );
    const [trade] = result.trades;
    expect(trade?.commission).toBeCloseTo(
      100 * 10 * 0.001 + 110 * 10 * 0.001,
      9,
    );
    expect(trade?.pnl).toBeCloseTo(100 - 2.1, 9);
  });

  it('moves fills against the trader by the slippage', () => {
    const result = test(
      'enter long when barIndex == 0\nexit long when barIndex == 2',
      rows,
      {},
      'strategy "S" { sizing: "units", size: 1, capital: 1000, slippage: 5 }\n',
    );
    expect(result.trades[0]?.entryPrice).toBeCloseTo(100.05, 9);
    expect(result.trades[0]?.exitPrice).toBeCloseTo(109.95, 9);
  });

  it('sizes by a percentage of the equity', () => {
    const result = test(
      'enter long when barIndex == 0\nexit long when barIndex == 2',
      rows,
      {},
      'strategy "S" { sizing: "percent", size: 50, capital: 1000 }\n',
    );
    expect(result.trades[0]?.qty).toBeCloseTo(5, 9);
  });

  it('sizes by a cash amount', () => {
    const result = test(
      'enter long when barIndex == 0',
      rows,
      {},
      'strategy "S" { sizing: "cash", size: 300, capital: 1000 }\n',
    );
    expect(result.openTrades[0]?.qty).toBeCloseTo(3, 9);
  });

  it('caps an order by the leverage', () => {
    const result = test(
      'enter long when barIndex == 0',
      rows,
      {},
      'strategy "S" { sizing: "units", size: 50, capital: 1000 }\n',
    );
    expect(result.openTrades[0]?.qty).toBeCloseTo(10, 9);
  });

  it('takes the size of an order over the default', () => {
    const result = test('enter long when barIndex == 0 { size: 2 }', rows);
    expect(result.openTrades[0]?.qty).toBe(2);
  });

  it('lets options override the properties', () => {
    const result = test('enter long when barIndex == 0', rows, {
      strategy: { size: 3 },
    });
    expect(result.openTrades[0]?.qty).toBe(3);
  });
});

describe('position management', () => {
  const rows: Row[] = [
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [100, 101, 99, 100],
  ];

  it('reverses into the opposite side', () => {
    const result = test(
      'enter long when barIndex == 0\nenter short when barIndex == 2',
      rows,
    );
    expect(
      result.trades.map((trade) => [trade.side, trade.exitReason]),
    ).toEqual([['long', 'reverse']]);
    expect(result.openTrades[0]?.side).toBe('short');
  });

  it('adds to a position up to the pyramiding limit', () => {
    const body = 'enter long when barIndex < 4';
    const one = test(body, rows);
    expect(one.openTrades).toHaveLength(1);
    const three = test(body, rows, { strategy: { pyramiding: 3 } });
    expect(three.openTrades).toHaveLength(3);
  });

  it('closes part of a position', () => {
    const result = test(
      'enter long when barIndex == 0 { size: 4 }\nexit long when barIndex == 2 { size: 25 }',
      rows,
    );
    expect(result.trades).toHaveLength(1);
    expect(result.trades[0]?.qty).toBe(1);
    expect(result.openTrades[0]?.qty).toBe(3);
  });

  it('sets orders from dynamic expressions at signal time', () => {
    const data: Row[] = [
      [100, 101, 99, 100],
      [100, 101, 99, 100],
      [100, 101, 93, 94],
    ];
    const result = test(
      'enter long when barIndex == 0 { stop: close - 6 }',
      data,
    );
    expect(result.trades[0]).toMatchObject({
      exitPrice: 94,
      exitReason: 'stop',
    });
  });
});

describe('metrics', () => {
  const rows: Row[] = [
    [100, 101, 99, 100],
    [100, 101, 99, 100],
    [110, 111, 109, 110],
    [110, 111, 109, 110],
    [105, 106, 104, 105],
    [100, 101, 99, 100],
    [115, 116, 114, 115],
    [125, 126, 124, 125],
    [100, 101, 99, 100],
  ];
  const body = [
    'enter long when barIndex == 0',
    'exit long when barIndex == 2',
    'enter long when barIndex == 3',
    'exit long when barIndex == 4',
    'enter short when barIndex == 5',
    'exit when barIndex == 6',
  ].join('\n');

  it('counts wins, losses and ratios', () => {
    const { metrics } = test(body, rows);
    expect(metrics.all.trades).toBe(3);
    expect(metrics.all.winners).toBe(1);
    expect(metrics.all.losers).toBe(2);
    expect(metrics.all.netProfit).toBe(-5);
    expect(metrics.all.grossProfit).toBe(10);
    expect(metrics.all.grossLoss).toBe(15);
    expect(metrics.all.profitFactor).toBeCloseTo(10 / 15, 9);
    expect(metrics.all.percentProfitable).toBeCloseTo(1 / 3, 9);
    expect(metrics.all.largestLoss).toBe(-10);
    expect(metrics.long.trades).toBe(2);
    expect(metrics.short.trades).toBe(1);
    expect(metrics.all.maxConsecutiveLosses).toBe(2);
  });

  it('measures the drawdown on the equity curve', () => {
    const { metrics, equity, drawdown } = test(body, rows);
    expect(equity).toHaveLength(rows.length);
    expect(metrics.risk.maxDrawdown).toBeGreaterThan(0);
    expect(Math.max(...drawdown)).toBeCloseTo(
      metrics.risk.maxDrawdownPercent,
      9,
    );
    expect(metrics.risk.finalEquity).toBe(995);
    expect(metrics.risk.totalReturn).toBeCloseTo(-0.005, 9);
    expect(metrics.risk.buyAndHold).toBe(0);
  });

  it('has an empty report without trades', () => {
    const { metrics } = test('show close', rows);
    expect(metrics.all.trades).toBe(0);
    expect(metrics.all.profitFactor).toBe(0);
    expect(metrics.risk.totalReturn).toBe(0);
  });
});

describe('no look-ahead', () => {
  it('gives the same trades before a change in later candles', () => {
    const body = [
      'let fast = ema(close, 3)',
      'let slow = ema(close, 8)',
      'enter long when crossover(fast, slow) { stop: close - 3 }',
      'exit long when crossunder(fast, slow)',
    ].join('\n');
    const base: Row[] = Array.from({ length: 120 }, (_, index) => {
      const price = 100 + Math.sin(index / 4) * 10;
      return [price, price + 1, price - 1, price + 0.3];
    });
    const changed = base.map((row, index): Row =>
      index >= 80 ? [row[0] + 25, row[1] + 25, row[2] + 25, row[3] + 25] : row,
    );
    const first = test(body, base, {}, 'strategy "S" { size: 100 }\n');
    const second = test(body, changed, {}, 'strategy "S" { size: 100 }\n');
    const early = (trades: typeof first.trades) =>
      trades.filter((trade) => trade.exitBar < 80);
    expect(early(first.trades).length).toBeGreaterThan(0);
    expect(early(second.trades)).toEqual(early(first.trades));
    expect(first.equity.slice(0, 79)).toEqual(second.equity.slice(0, 79));
  });
});

describe('pending orders', () => {
  it('leaves out an exit that has nothing to close', () => {
    const rows: Row[] = flat(4);
    const result = test('exit long when isLast\nenter long when isLast', rows);
    expect(result.pending.map((order) => order.action)).toEqual(['enter']);
  });
});
