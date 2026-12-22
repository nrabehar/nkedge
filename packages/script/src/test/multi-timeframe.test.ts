import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { createFrameView, aggregate } from '../runtime/frames';
import type { SeriesOutput } from '../runtime/outputs';
import { requiredFrames } from '../runtime/requirements';
import { run, type RunOptions } from '../runtime/run';
import { bucketStart, frameKey, parseTimeframe } from '../runtime/timeframe';
import type { Candle } from '../runtime/value';
import { diagnose } from './helpers';

const HEADER = 'indicator "T"\n';
const START = Date.UTC(2026, 0, 5);

const candlesOf = (
  closes: readonly number[],
  seconds = 60,
  start = START,
): Candle[] =>
  closes.map((close, index) => ({
    time: start + index * seconds * 1000,
    open: close - 0.5,
    high: close + 1,
    low: close - 1,
    close,
    volume: 10,
  }));

const series = (
  source: string,
  candles: readonly Candle[],
  seconds = 60,
  options: RunOptions = {},
): (number | null)[][] => {
  const analysis = analyze(HEADER + source);
  const errors = analysis.diagnostics.filter(
    (item) => item.severity === 'error',
  );
  if (errors.length > 0)
    throw new Error(errors.map((item) => item.message).join('\n'));
  const result = run(analysis, candles, {
    deriveFrames: true,
    ...options,
    symbol: { timeframeSeconds: seconds },
  });
  if (result.error) throw new Error(result.error.message);
  return result.outputs
    .filter((output): output is SeriesOutput => output.kind === 'series')
    .map((output) =>
      output.values.map((value) => (Number.isNaN(value) ? null : value)),
    );
};

const RAMP = Array.from({ length: 30 }, (_, index) => index + 1);

describe('timeframes', () => {
  it('parses every unit', () => {
    expect(parseTimeframe('15m')?.seconds).toBe(900);
    expect(parseTimeframe('4H')?.seconds).toBe(14_400);
    expect(parseTimeframe('1D')?.seconds).toBe(86_400);
    expect(parseTimeframe('1W')?.seconds).toBe(604_800);
    expect(parseTimeframe('3M')?.months).toBe(3);
    expect(parseTimeframe('0m')).toBeUndefined();
    expect(parseTimeframe('hour')).toBeUndefined();
  });

  it('aligns days, weeks on Monday and months on the calendar', () => {
    const day = parseTimeframe('1D');
    const week = parseTimeframe('1W');
    const month = parseTimeframe('1M');
    if (!day || !week || !month) throw new Error('timeframes');
    const wednesday = Date.UTC(2026, 0, 7, 13, 30);
    expect(bucketStart(wednesday, day)).toBe(Date.UTC(2026, 0, 7));
    expect(bucketStart(wednesday, week)).toBe(Date.UTC(2026, 0, 5));
    expect(bucketStart(wednesday, month)).toBe(Date.UTC(2026, 0, 1));
    expect(bucketStart(Date.UTC(2026, 1, 28, 23), month)).toBe(
      Date.UTC(2026, 1, 1),
    );
  });

  it('aggregates candles into higher bars', () => {
    const five = parseTimeframe('5m');
    if (!five) throw new Error('timeframe');
    const bars = aggregate(candlesOf(RAMP), five);
    expect(bars).toHaveLength(6);
    expect(bars[0]).toMatchObject({
      time: START,
      open: 0.5,
      high: 6,
      low: 0,
      close: 5,
      volume: 50,
    });
  });

  it('finds the last closed bar of a frame', () => {
    const five = parseTimeframe('5m');
    if (!five) throw new Error('timeframe');
    const view = createFrameView(candlesOf(RAMP), five);
    expect([0, 4, 5, 9, 10].map((bar) => view.closed(bar))).toEqual([
      -1, -1, 0, 0, 1,
    ]);
    expect(view.developing(7)).toMatchObject({ high: 9, low: 5, close: 8 });
  });
});

describe('on blocks', () => {
  it('gives the last closed higher-timeframe value', () => {
    const [values] = series('show on "5m" { close }', candlesOf(RAMP));
    expect(values?.slice(0, 12)).toEqual([
      null,
      null,
      null,
      null,
      null,
      5,
      5,
      5,
      5,
      5,
      10,
      10,
    ]);
  });

  it('follows the developing bar when live', () => {
    const [last, top] = series(
      'show on "5m" live { close }\nshow on "5m" live { high }',
      candlesOf(RAMP),
    );
    expect(last?.slice(0, 8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(top?.slice(5, 10)).toEqual([7, 8, 9, 10, 11]);
  });

  it('computes indicators on the higher series', () => {
    const closes = [10, 12, 11, 15, 14, 18, 17, 21, 20, 24, 22, 26];
    const candles = candlesOf(closes, 3600);
    const [fast] = series('show on "2H" { ema(close, 2) }', candles, 3600);
    const higher = aggregate(
      candles,
      parseTimeframe('2H') ?? { text: '', seconds: 0, months: 0 },
    );
    const k = 2 / 3;
    const expected: number[] = [];
    higher.forEach((bar, index) => {
      const previous = expected[index - 1];
      expected.push(
        previous === undefined ? bar.close : bar.close * k + previous * (1 - k),
      );
    });
    for (let bar = 2; bar < closes.length; bar += 1) {
      const bucket = Math.floor(bar / 2);
      expect(fast?.[bar]).toBeCloseTo(expected[bucket - 1] ?? 0, 9);
    }
  });

  it('supports recurrences and several lets in the block', () => {
    const [total] = series(
      'show on "5m" {\n  let sum = 0.0 then sum.prev + volume\n  let mean = sum / (barIndex + 1)\n  mean\n}',
      candlesOf(RAMP),
    );
    expect(total?.[5]).toBe(0);
    expect(total?.[10]).toBe(25);
    expect(total?.[29]).toBe(40);
  });

  it('unpacks tuples', () => {
    const [top, bottom] = series(
      'let (h, l) = on "5m" { (high, low) }\nshow h\nshow l',
      candlesOf(RAMP),
    );
    expect(top?.[5]).toBe(6);
    expect(bottom?.[5]).toBe(0);
    expect(top?.[10]).toBe(11);
  });

  it('reads the timeframe from a param and shares params with the block', () => {
    const source =
      'param tf = "5m" { options: ["5m", "15m"] }\nparam len = 2\nshow on tf { sma(close, len) }';
    const long = Array.from({ length: 60 }, (_, index) => index + 1);
    const [five] = series(source, candlesOf(long));
    const [fifteen] = series(source, candlesOf(long), 60, {
      params: { tf: '15m' },
    });
    expect(five?.[10]).toBeCloseTo((5 + 10) / 2, 9);
    expect(fifteen?.[29]).toBeNull();
    expect(fifteen?.[45]).toBeCloseTo((30 + 45) / 2, 9);
  });

  it('uses constants declared outside the block', () => {
    const [values] = series(
      'let scale = 2\nshow on "5m" { close * scale }',
      candlesOf(RAMP),
    );
    expect(values?.[5]).toBe(10);
  });

  it('can be used with the chart timeframe itself', () => {
    const [values] = series('show on "1m" { close }', candlesOf(RAMP));
    expect(values?.slice(0, 4)).toEqual([null, 1, 2, 3]);
  });

  it('prefers frames supplied from outside', () => {
    const frame: Candle[] = [
      { time: START, open: 0, high: 100, low: 0, close: 77, volume: 1 },
      {
        time: START + 300_000,
        open: 0,
        high: 100,
        low: 0,
        close: 88,
        volume: 1,
      },
    ];
    const [values] = series('show on "5m" { close }', candlesOf(RAMP), 60, {
      frames: { 300: frame },
    });
    expect(values?.[4]).toBeNull();
    expect(values?.[5]).toBe(77);
    expect(values?.[10]).toBe(88);
  });

  it('never looks ahead', () => {
    const source = [
      'show on "5m" { ema(close, 3) }',
      'show on "5m" live { rsi(close, 3) }',
      'show on "15m" { highest(high, 2) }',
    ].join('\n');
    const base = Array.from(
      { length: 90 },
      (_, index) => 100 + ((index * 7) % 13),
    );
    const changed = base.map((value, index) =>
      index >= 50 ? value + 40 : value,
    );
    const first = series(source, candlesOf(base));
    const second = series(source, candlesOf(changed));
    first.forEach((values, index) => {
      expect(values.slice(0, 50)).toEqual(second[index]?.slice(0, 50));
    });
  });

  it('reports a timeframe the chart cannot build when deriving', () => {
    expect(() =>
      series('show on "1m" { close }', candlesOf(RAMP, 300), 300),
    ).toThrow(/cannot be built/);
    expect(() =>
      series('show on "7m" { close }', candlesOf(RAMP), 300),
    ).toThrow(/cannot be built/);
  });

  it('reads the real bars of the chosen timeframe, not the chart bars', () => {
    const real = candlesOf([100, 200, 300, 400, 500, 600], 300);
    const [values] = series('show on "5m" { close }', candlesOf(RAMP), 60, {
      deriveFrames: false,
      frames: { 300: real },
    });
    expect(values?.slice(0, 16)).toEqual([
      ...Array.from({ length: 5 }, () => null),
      ...Array.from({ length: 5 }, () => 100),
      ...Array.from({ length: 5 }, () => 200),
      300,
    ]);
  });

  it('refuses to rebuild a timeframe from the chart when no data was supplied', () => {
    expect(() =>
      series('show on "5m" { close }', candlesOf(RAMP), 60, {
        deriveFrames: false,
      }),
    ).toThrow(/No 5m data was supplied/);
  });

  it('reads a finer timeframe from its own bars', () => {
    const fine = candlesOf(
      Array.from({ length: 30 }, (_, index) => 1000 + index),
      60,
    );
    const chart = candlesOf([1, 2, 3, 4, 5, 6], 300);
    const [values] = series('show on "1m" { close }', chart, 300, {
      deriveFrames: false,
      frames: { 60: fine },
    });
    expect(values).toEqual([null, 1004, 1009, 1014, 1019, 1024]);
  });

  it('keys monthly frames apart from fixed-length ones', () => {
    const month = parseTimeframe('1M');
    const days = parseTimeframe('30D');
    if (!month || !days) throw new Error('timeframes');
    expect(frameKey(month)).not.toBe(frameKey(days));
  });

  it('rejects a bad timeframe name while checking', () => {
    expect(diagnose(`${HEADER}show on "5 minutes" { close }`)).toContain(
      'error:S064',
    );
  });

  it('rejects values that change bar by bar from the outside', () => {
    expect(
      diagnose(`${HEADER}let fast = ema(close, 3)\nshow on "5m" { fast + 1 }`),
    ).toContain('error:S061');
  });

  it('rejects statements other than lets and a final value', () => {
    expect(diagnose(`${HEADER}show on "5m" { show close }`)).toContain(
      'error:S060',
    );
    expect(diagnose(`${HEADER}show on "5m" { let a = close }`)).toContain(
      'error:S060',
    );
  });

  it('rejects nesting and use inside functions', () => {
    expect(diagnose(`${HEADER}show on "5m" { on "15m" { close } }`)).toContain(
      'error:S062',
    );
    expect(
      diagnose(`${HEADER}fn f() { on "5m" { close } }\nshow f()`),
    ).toContain('error:S062');
  });

  it('requires a timeframe that does not change from bar to bar', () => {
    expect(
      diagnose(
        `${HEADER}show on (if close > open { "5m" } else { "15m" }) { close }`,
      ),
    ).toContain('error:S040');
  });
});

const expectClose = (
  actual: number | null | undefined,
  wanted: number | null,
) => {
  if (wanted === null) expect(actual ?? null).toBeNull();
  else expect(actual).toBeCloseTo(wanted, 9);
};

describe('on blocks against a direct run', () => {
  const LETS = [
    'let fast = ema(close, 3)',
    'let slow = sma(close, 4)',
    'let swing = rsi(close, 3) + atr(2)',
    'let top = highest(high, 3)',
    'let sum = 0.0 then sum.prev + volume * (if close > open { 1.0 } else { 2.0 })',
    'let gate = if fast > slow { ema(close, 2) } else { 0.0 }',
  ];
  const FINAL = 'fast + slow + swing + top + sum + gate';
  const wild = Array.from(
    { length: 120 },
    (_, index) => 100 + Math.sin(index / 3) * 8 + ((index * 17) % 7),
  );
  const chart = candlesOf(wild);
  const five = parseTimeframe('5m');
  const plain = analyze(`${HEADER}${LETS.join('\n')}\nshow ${FINAL}`);

  const reference = (bar: number): (number | null)[] => {
    if (!five) throw new Error('timeframe');
    const higher = aggregate(chart.slice(0, bar + 1), five);
    const result = run(plain, higher, { symbol: { timeframeSeconds: 300 } });
    const [output] = result.outputs.filter(
      (item): item is SeriesOutput => item.kind === 'series',
    );
    return (output?.values ?? []).map((value) =>
      Number.isNaN(value) ? null : value,
    );
  };

  it('matches a plain run over the bars known so far', () => {
    expect(
      plain.diagnostics.filter((item) => item.severity === 'error'),
    ).toEqual([]);
    const body = `${LETS.join('\n')}\n${FINAL}`;
    const [closed] = series(`show on "5m" {\n${body}\n}`, chart);
    const [live] = series(`show on "5m" live {\n${body}\n}`, chart);
    for (let bar = 0; bar < chart.length; bar += 1) {
      const known = reference(bar);
      expectClose(closed?.[bar], known[known.length - 2] ?? null);
      expectClose(live?.[bar], known[known.length - 1] ?? null);
    }
  });
});

describe('required frames', () => {
  it('lists the frames a script reads, from constants and params', () => {
    const analysis = analyze(
      `${HEADER}param tf = "4H"\nshow on "1D" { close }\nshow on tf { close }\nshow on "1m" { close }`,
    );
    expect(requiredFrames(analysis, 60).map((item) => item.text)).toEqual([
      '4H',
      '1D',
    ]);
    expect(
      requiredFrames(analysis, 60, { tf: '1W' }).map((item) => item.text),
    ).toEqual(['1D', '1W']);
  });

  it('skips frames the chart timeframe already is', () => {
    const analysis = analyze(`${HEADER}show on "1D" { close }`);
    expect(requiredFrames(analysis, 86_400)).toEqual([]);
  });
});
