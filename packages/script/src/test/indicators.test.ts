import { describe, expect, it } from 'vitest';

import { execute, seriesOf, values } from './helpers';

const HEADER = 'indicator "T"\n';

const line = (body: string, closes: readonly number[], spread = 1) =>
  values(seriesOf(execute(HEADER + body, closes, {}, spread).outputs));

const nth = (body: string, closes: readonly number[], index: number) =>
  values(seriesOf(execute(HEADER + body, closes).outputs, index));

describe('moving averages', () => {
  it('sma waits for a full window', () => {
    expect(line('show sma(close, 3)', [1, 2, 3, 4, 5])).toEqual([
      null,
      null,
      2,
      3,
      4,
    ]);
  });

  it('ema starts on the first value', () => {
    expect(line('show ema(close, 3)', [1, 2, 3])).toEqual([1, 1.5, 2.25]);
  });

  it('wilder smoothing is seeded with an sma', () => {
    expect(line('show wilder(close, 3)', [3, 6, 9, 12])).toEqual([
      null,
      null,
      6,
      8,
    ]);
  });

  it('wma weights recent bars more', () => {
    expect(line('show wma(close, 3)', [1, 2, 3, 4])).toEqual([
      null,
      null,
      2.333333,
      3.333333,
    ]);
  });

  it('hma follows the Hull formula', () => {
    const result = line('show hma(close, 4)', [1, 2, 3, 4, 5, 6, 7, 8]);
    expect(result.slice(0, 3).every((value) => value === null)).toBe(true);
    expect(result[7]).toBeCloseTo(8, 5);
  });

  it('vwma weights by volume', () => {
    const result = line('show vwma(close, 2)', [10, 20]);
    expect(result[1]).toBeCloseTo((10 * 100 + 20 * 101) / 201, 6);
  });
});

describe('windows', () => {
  it('highest and lowest', () => {
    expect(line('show highest(close, 3)', [1, 5, 2, 3, 1])).toEqual([
      null,
      null,
      5,
      5,
      3,
    ]);
    expect(line('show lowest(close, 3)', [4, 5, 2, 3, 1])).toEqual([
      null,
      null,
      2,
      2,
      1,
    ]);
  });

  it('bars since the extreme', () => {
    expect(line('show highestBar(close, 3)', [1, 5, 2, 3])).toEqual([
      null,
      null,
      -1,
      -2,
    ]);
    expect(line('show lowestBar(close, 3)', [4, 1, 2, 3])).toEqual([
      null,
      null,
      -1,
      -2,
    ]);
  });

  it('change and rate default to one bar', () => {
    expect(line('show change(close)', [1, 3, 6])).toEqual([null, 2, 3]);
    expect(line('show change(close, 2)', [1, 3, 6])).toEqual([null, null, 5]);
    expect(line('show rate(close)', [100, 110])).toEqual([null, 10]);
  });

  it('population standard deviation', () => {
    expect(line('show stdev(close, 5)', [1, 2, 3, 4, 5])[4]).toBeCloseTo(
      Math.SQRT2,
      6,
    );
  });

  it('rolling sum and spread', () => {
    expect(line('show sum(close, 2)', [1, 2, 3])).toEqual([null, 3, 5]);
    expect(line('show spread(close, 2)', [1, 4, 2])).toEqual([null, 3, 2]);
  });

  it('linear regression follows a straight line', () => {
    expect(line('show linreg(close, 4)', [2, 4, 6, 8, 10])[4]).toBeCloseTo(
      10,
      6,
    );
  });

  it('carries the last known value', () => {
    expect(
      line('show carry(if close > 1 { close } else { none })', [1, 2, 1, 3]),
    ).toEqual([null, 2, 2, 3]);
  });
});

describe('oscillators', () => {
  const STOCKCHARTS = [
    44.3389, 44.0902, 44.1497, 43.6124, 44.3278, 44.8264, 45.0955, 45.4766,
    45.8431, 46.0826, 45.8931, 46.0328, 45.614, 46.282, 46.282, 46.0028,
  ];

  it('rsi matches the reference worked example', () => {
    const result = line('show rsi(close, 14)', STOCKCHARTS);
    expect(result.slice(0, 14).every((value) => value === null)).toBe(true);
    expect(result[14]).toBeCloseTo(70.53, 1);
    expect(result[15]).toBeCloseTo(66.32, 1);
  });

  it('rsi saturates', () => {
    const rising = Array.from({ length: 20 }, (_, index) => index + 1);
    expect(line('show rsi(close, 5)', rising)[19]).toBe(100);
    expect(line('show rsi(close, 5)', rising.toReversed())[19]).toBe(0);
  });

  it('true range and atr', () => {
    expect(line('show trueRange', [10, 12], 1)).toEqual([2, 3]);
    expect(line('show atr(2)', [10, 12, 14], 1)[2]).toBeCloseTo(2.75, 6);
  });

  it('stochastic oscillator', () => {
    const result = line('show stoch(close, high, low, 3)', [1, 2, 3, 4], 0);
    expect(result[3]).toBe(100);
  });

  it('macd returns line, signal and histogram', () => {
    const result = execute(
      HEADER +
        'let (line, signal, hist) = macd(close, 3, 6, 2)\nshow line\nshow signal\nshow hist',
      [1, 2, 3, 4, 5, 6, 7, 8],
    );
    const [a, b, c] = [0, 1, 2].map((index) =>
      values(seriesOf(result.outputs, index)),
    );
    a?.forEach((value, index) => {
      expect((value ?? 0) - (b?.[index] ?? 0)).toBeCloseTo(c?.[index] ?? 0, 5);
    });
    expect(a?.[0]).toBe(0);
  });

  it('bollinger bands', () => {
    const result = execute(
      HEADER +
        'let (mid, up, low) = bollinger(close, 5, 2)\nshow mid\nshow up\nshow low',
      [1, 2, 3, 4, 5],
    );
    expect(values(seriesOf(result.outputs, 0))[4]).toBe(3);
    expect(values(seriesOf(result.outputs, 1))[4]).toBeCloseTo(
      3 + 2 * Math.SQRT2,
      6,
    );
    expect(values(seriesOf(result.outputs, 2))[4]).toBeCloseTo(
      3 - 2 * Math.SQRT2,
      6,
    );
  });

  it('cci, mfi and obv produce finite values', () => {
    const closes = [10, 11, 12, 11, 13, 14, 13, 15];
    for (const body of [
      'show cci(close, 4)',
      'show mfi(close, 4, volume)',
      'show obv()',
    ]) {
      const result = line(body, closes);
      expect(result[result.length - 1]).not.toBeNull();
    }
  });

  it('supertrend flips with the trend', () => {
    const closes = [
      10, 11.3, 12.6, 13.9, 15.2, 16.5, 15.1, 12.8, 10.4, 8.1, 5.9, 3.7,
    ];
    const result = execute(
      HEADER + 'let (value, direction) = supertrend(0.5, 3)\nshow direction',
      closes,
    );
    const directions = values(seriesOf(result.outputs));
    expect(directions[4]).toBe(-1);
    expect(directions[11]).toBe(1);
  });

  it('supertrend stays empty until the ATR is ready', () => {
    const closes = [10, 11.3, 12.6, 13.9, 15.2, 16.5];
    const result = execute(
      HEADER + 'let (value, direction) = supertrend(0.5, 3)\nshow value',
      closes,
    );
    const series = values(seriesOf(result.outputs));
    expect(series.slice(0, 2)).toEqual([null, null]);
    expect(series[3]).not.toBeNull();
  });

  it('vwap resets every day', () => {
    const result = line('show vwap(close)', [10, 20]);
    expect(result[0]).toBe(10);
    expect(result[1]).toBeCloseTo((10 * 100 + 20 * 101) / 201, 6);
  });
});

describe('signals', () => {
  it('crossover and crossunder', () => {
    const closes = [1, 3, 1, 3];
    expect(
      nth('show if crossover(close, 2) { 1 } else { 0 }', closes, 0),
    ).toEqual([0, 1, 0, 1]);
    expect(
      nth('show if crossunder(close, 2) { 1 } else { 0 }', closes, 0),
    ).toEqual([0, 0, 1, 0]);
    expect(
      nth('show if crosses(close, 2) { 1 } else { 0 }', closes, 0),
    ).toEqual([0, 1, 1, 1]);
  });

  it('rising and falling', () => {
    expect(
      line('show if rising(close, 2) { 1 } else { 0 }', [1, 2, 3, 2]),
    ).toEqual([0, 0, 1, 0]);
    expect(
      line('show if falling(close, 2) { 1 } else { 0 }', [3, 2, 1, 2]),
    ).toEqual([0, 0, 1, 0]);
  });

  it('pivots are confirmed after the right bars', () => {
    const closes = [1, 2, 5, 2, 1, 2, 3];
    const result = line('show pivotHigh(close, 2, 2)', closes);
    expect(result).toEqual([null, null, null, null, 5, null, null]);
    expect(line('show pivotLow(close, 2, 2)', [5, 4, 1, 4, 5])).toEqual([
      null,
      null,
      null,
      null,
      1,
    ]);
  });

  it('latest and barsSince', () => {
    expect(
      line('show latest(close, when: close > 1)', [1, 2, 1, 3, 1]),
    ).toEqual([null, 2, 2, 3, 3]);
    expect(line('show barsSince(close > 1)', [1, 2, 1, 1, 3])).toEqual([
      null,
      0,
      1,
      2,
      0,
    ]);
  });
});

describe('market values', () => {
  it('exposes price derivatives', () => {
    expect(line('show mid', [10], 2)).toEqual([10]);
    expect(line('show typical', [10], 3)).toEqual([10]);
    expect(line('show barIndex', [5, 5, 5])).toEqual([0, 1, 2]);
  });

  it('exposes symbol and frame information', () => {
    const result = execute(
      HEADER + 'show len(symbol.ticker) + frame.seconds',
      [1],
      { symbol: { ticker: 'EURUSD', timeframeSeconds: 900 } },
    );
    expect(values(seriesOf(result.outputs))).toEqual([906]);
  });
});

describe('parabolic sar', () => {
  const closes = [
    10, 11, 12.5, 13, 14.2, 15, 14.1, 13.2, 12.6, 11.4, 10.8, 11.9, 13.1, 14.6,
    15.8,
  ];

  it('stays empty on the first bar and starts below a rising market', () => {
    const result = line('show psar()', closes);
    expect(result[0]).toBeNull();
    expect(result[1]).not.toBeNull();
    expect(result[1]).toBeLessThan(closes[1] ?? 0);
  });

  it('flips above the price when the trend turns down', () => {
    const result = line('show psar(0.02, 0.02, 0.2)', closes);
    const index = closes.length - 5;
    expect(result[index]).toBeGreaterThan(closes[index] ?? 0);
    expect(result[closes.length - 1]).toBeLessThan(
      closes[closes.length - 1] ?? 0,
    );
  });

  it('uses the standard factors by default', () => {
    expect(line('show psar()', closes)).toEqual(
      line('show psar(0.02, 0.02, 0.2)', closes),
    );
  });
});
