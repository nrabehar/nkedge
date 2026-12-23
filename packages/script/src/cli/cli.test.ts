import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { backtest } from '../backtest';
import { handle } from './handle';
import { stringify } from './json';

type Path = (string | number)[];

const pick = (value: unknown, ...path: Path): unknown => {
  let current: unknown = value;
  for (const key of path) {
    if (current === null || typeof current !== 'object') return undefined;
    current = Reflect.get(current, key);
  }
  return current;
};

const send = (request: unknown): unknown => {
  const reply: unknown = JSON.parse(stringify(handle(request)));
  return reply;
};

const netProfit = (reply: unknown): number =>
  Number(pick(reply, 'metrics', 'all', 'netProfit'));

const code = (reply: unknown): unknown => pick(reply, 'error', 'code');

const STEP = 3600;
const START = 1_767_571_200;

const rows = Array.from({ length: 300 }, (_, index) => {
  const close = 100 + Math.sin(index / 7) * 8 + index * 0.02;
  return {
    time: START + index * STEP,
    open: close - 0.3,
    high: close + 1,
    low: close - 1,
    close,
    volume: 10,
  };
});

const STRATEGY = `strategy("S", capital=1000, size=100)
length = input(5, min=2, max=50)
fast = ema(close, length)
slow = ema(close, 20)
enter long when crossover(fast, slow)
exit long when crossunder(fast, slow)
`;

describe('script cli', () => {
  it('describes a script and its inputs', () => {
    const reply = send({ command: 'check', source: STRATEGY, step: STEP });
    expect(reply).toMatchObject({
      ok: true,
      kind: 'strategy',
      title: 'S',
      resolved: { length: 5 },
      diagnostics: [],
      params: [
        {
          name: 'length',
          label: 'length',
          kind: 'int',
          default: 5,
          min: 2,
          max: 50,
          step: null,
          options: null,
        },
      ],
    });
  });

  it('lists the higher timeframes a script asks for', () => {
    const reply = send({
      command: 'check',
      source: 'indicator("M")\ntrend = on "4H": ema(close, 5)\nshow trend',
      step: STEP,
    });
    expect(pick(reply, 'frames')).toEqual([
      { text: '4H', seconds: 14_400, months: 0 },
    ]);
  });

  it('runs a script on monthly candles keyed by minus the month count', () => {
    const monthly = [0, 1, 2].map((index) => ({
      ...rows[0],
      time: Date.UTC(2026, index, 1) / 1000,
      close: 50 + index,
    }));
    const reply = send({
      command: 'run',
      source: 'indicator("M")\nshow on "1M": close',
      candles: rows.slice(0, 50),
      step: STEP,
      frames: { '-1': monthly },
    });
    expect(pick(reply, 'ok')).toBe(true);
    expect(
      code(
        send({
          command: 'run',
          source: 'indicator("M")\nshow close',
          candles: rows.slice(0, 5),
          frames: { '0': monthly },
        }),
      ),
    ).toBe('bad-request');
  });

  it('reports diagnostics with positions', () => {
    const reply = send({
      command: 'check',
      source: 'indicator("T")\nshow nope',
    });
    expect(pick(reply, 'diagnostics')).toEqual([
      expect.objectContaining({ code: 'S001', line: 2, column: 6 }),
    ]);
  });

  it('backtests like the library does, with times in seconds', () => {
    const reply = send({
      command: 'backtest',
      source: STRATEGY,
      candles: rows,
      step: STEP,
      params: { length: 8 },
    });
    expect(pick(reply, 'ok')).toBe(true);
    const direct = backtest(
      analyze(STRATEGY),
      rows.map((row) => ({ ...row, time: row.time * 1000 })),
      { params: { length: 8 } },
    ).backtest;
    expect(pick(reply, 'trades')).toHaveLength(direct.trades.length);
    expect(pick(reply, 'trades', 0, 'pnl')).toBe(direct.trades[0]?.pnl);
    expect(pick(reply, 'trades', 0, 'entryTime')).toBe(
      (direct.trades[0]?.entryTime ?? 0) / 1000,
    );
    expect(pick(reply, 'equity')).toHaveLength(rows.length);
  });

  it('applies strategy properties on top of the header', () => {
    const free = send({ command: 'backtest', source: STRATEGY, candles: rows });
    const costly = send({
      command: 'backtest',
      source: STRATEGY,
      candles: rows,
      strategy: { commission: 5 },
    });
    expect(netProfit(costly)).toBeLessThan(netProfit(free));
  });

  it('runs an indicator and returns plain series', () => {
    const reply = send({
      command: 'run',
      source: 'indicator("T")\nshow sma(close, 3) as "Mean"',
      candles: rows.slice(0, 5),
    });
    expect(pick(reply, 'outputs', 0, 'kind')).toBe('series');
    expect(pick(reply, 'outputs', 0, 'values', 0)).toBeNull();
    expect(pick(reply, 'outputs', 0, 'values', 1)).toBeNull();
    const mean =
      ((rows[0]?.close ?? 0) + (rows[1]?.close ?? 0) + (rows[2]?.close ?? 0)) /
      3;
    expect(Number(pick(reply, 'outputs', 0, 'values', 2))).toBeCloseTo(mean);
  });

  it('ranks a parameter grid and keeps a held-out tail', () => {
    const reply = send({
      command: 'optimize',
      source: STRATEGY,
      candles: rows,
      step: STEP,
      grid: { length: [3, 5, 8, 13] },
      metric: 'netProfit',
      top: 2,
      validation: 0.3,
    });
    expect(reply).toMatchObject({
      ok: true,
      combinations: 4,
      trainingBars: 210,
      validationBars: 90,
    });
    expect(pick(reply, 'results')).toHaveLength(2);
    expect(Number(pick(reply, 'results', 0, 'score'))).toBeGreaterThanOrEqual(
      Number(pick(reply, 'results', 1, 'score')),
    );
    expect(pick(reply, 'results', 0, 'validation')).not.toBeNull();
    const alone = send({
      command: 'backtest',
      source: STRATEGY,
      candles: rows.slice(0, 210),
      params: { length: pick(reply, 'results', 0, 'params', 'length') },
    });
    expect(pick(reply, 'results', 0, 'score')).toBe(netProfit(alone));
  });

  it('ranks a metric that is better when lower the other way round', () => {
    const reply = send({
      command: 'optimize',
      source: STRATEGY,
      candles: rows,
      grid: { length: [3, 8, 13] },
      metric: 'maxDrawdownPercent',
      top: 3,
    });
    const scores = [0, 1, 2].map((index) =>
      Number(pick(reply, 'results', index, 'score')),
    );
    expect(scores).toEqual(scores.toSorted((a, b) => a - b));
  });

  it('refuses unknown metrics and oversized grids', () => {
    expect(
      code(
        send({
          command: 'optimize',
          source: STRATEGY,
          candles: rows,
          grid: { length: [3] },
          metric: 'luck',
        }),
      ),
    ).toBe('unknown-metric');
    const wide = Array.from({ length: 101 }, (_, index) => index);
    expect(
      code(
        send({
          command: 'optimize',
          source: STRATEGY,
          candles: rows,
          grid: { length: wide, other: wide },
        }),
      ),
    ).toBe('too-many-combinations');
  });

  it('converts and exports', () => {
    const converted = send({
      command: 'convert',
      source:
        'indicator "T" { overlay: true }\nparam n = 5\nshow sma(close, n)',
    });
    expect(pick(converted, 'source')).toBe(
      'indicator("T", overlay=True)\n\nn = input(5)\n\nshow sma(close, n)\n',
    );
    const pine = send({ command: 'export', source: STRATEGY, target: 'pine' });
    expect(String(pick(pine, 'code'))).toContain('strategy("S"');
    const mql = send({ command: 'export', source: STRATEGY, target: 'mql5' });
    expect(pick(mql, 'diagnostics')).toEqual([]);
    expect(String(pick(mql, 'code'))).toContain('void OnTick()');
  });

  it('answers bad requests with an error, not a crash', () => {
    expect(code(send({ command: 'nope' }))).toBe('unknown-command');
    expect(code(send({ command: 'backtest', source: 3 }))).toBe('bad-request');
    expect(
      pick(
        send({
          command: 'backtest',
          source: STRATEGY,
          candles: [{ time: 'x' }],
        }),
        'error',
        'message',
      ),
    ).toContain('candles[0].time');
    expect(
      pick(
        send({
          command: 'backtest',
          source: STRATEGY,
          strategy: { sizing: 'all' },
        }),
        'error',
        'message',
      ),
    ).toContain('strategy.sizing');
    expect(code(send('text'))).toBe('bad-request');
    expect(
      code(send({ command: 'backtest', source: 'indicator("x")\nshow nope' })),
    ).toBe('invalid-script');
  });
});
