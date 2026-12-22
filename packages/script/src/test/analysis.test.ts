import { describe, expect, it } from 'vitest';

import { execute, seriesOf, values } from './helpers';

const last = (source: string, closes: readonly number[]): number | null => {
  const found = values(
    seriesOf(execute('indicator "T"\n' + source, closes).outputs, 0),
  );
  return found[found.length - 1] ?? null;
};

const RAMP = [1, 2, 3, 4, 5, 6];
const WAVE = [1, 3, 2, 5, 4, 6, 3, 7];

describe('lagged measures', () => {
  it('reads momentum, rate of change and log return', () => {
    expect(last('show momentum(close, 2)', RAMP)).toBe(2);
    expect(last('show roc(close, 2)', RAMP)).toBeCloseTo(50, 9);
    expect(last('show logReturn(close, 1)', RAMP)).toBeCloseTo(
      Math.log(6 / 5),
      5,
    );
  });
});

describe('window statistics', () => {
  it('measures range, position and z-score', () => {
    expect(last('show range(close, 4)', RAMP)).toBe(3);
    expect(last('show normalize(close, 4)', RAMP)).toBe(1);
    expect(last('show zscore(close, 5)', RAMP)).toBeCloseTo(Math.SQRT2, 5);
  });

  it('fits a straight line', () => {
    expect(last('show slope(close, 5)', RAMP)).toBeCloseTo(1, 9);
    expect(last('show intercept(close, 5)', RAMP)).toBeCloseTo(2, 9);
    expect(last('show rsquared(close, 5)', RAMP)).toBeCloseTo(1, 9);
  });

  it('is symmetric on a ramp', () => {
    expect(last('show skewness(close, 5)', RAMP)).toBeCloseTo(0, 9);
    expect(last('show kurtosis(close, 5)', RAMP)).toBeCloseTo(-1.3, 9);
  });

  it('relates two series', () => {
    expect(last('show covariance(close, close * 2, 5)', RAMP)).toBeCloseTo(
      4,
      9,
    );
    expect(last('show beta(close * 3, close, 5)', RAMP)).toBeCloseTo(3, 9);
    expect(last('show autocorrelation(close, 4, 1)', WAVE)).not.toBeNull();
  });

  it('finds the deepest fall from a peak', () => {
    expect(last('show maxDrawdown(close, 4)', [10, 8, 9, 5])).toBeCloseTo(
      -0.5,
      9,
    );
    expect(last('show maxDrawdown(close, 3)', RAMP)).toBe(0);
  });

  it('remembers values at past conditions', () => {
    expect(last('show valueWhen(close > 3, close, 1)', RAMP)).toBe(5);
  });
});

describe('paintbar', () => {
  it('marks the bars where the condition holds', () => {
    const result = execute(
      'indicator "T"\npaintbar when close > 3 { color: red }',
      [1, 2, 3, 4, 5],
    );
    const [paintbar] = result.outputs;
    expect(paintbar).toMatchObject({
      kind: 'paintbar',
      active: [false, false, false, true, true],
    });
  });
});

describe('paths and cells', () => {
  it('collects one vertex per qualifying bar into a path', () => {
    const result = execute(
      'indicator "T"\ndraw path (time, close) when close > 2 { closed: true, width: 3 }',
      [1, 2, 3, 4, 5],
    );
    const [path] = result.outputs;
    expect(path).toMatchObject({
      kind: 'draw',
      shape: 'path',
      closed: true,
      width: 3,
    });
    expect(
      path?.kind === 'draw' ? path.items.map((item) => item.y1) : [],
    ).toEqual([3, 4, 5]);
  });

  it('places a text cell in a corner of the chart', () => {
    const result = execute(
      'indicator "T"\ndraw cell (0, 1) { text: fmt(close, "0.0"), corner: bottomLeft }',
      [1, 2, 3],
    );
    const [cell] = result.outputs;
    expect(cell).toMatchObject({ shape: 'cell', corner: 'bottomLeft' });
    expect(
      cell?.kind === 'draw'
        ? cell.items.map((item) => [item.x1, item.y1, item.text])
        : [],
    ).toEqual([[0, 1, '3.0']]);
  });
});

describe('candle output', () => {
  it('records the four values of every bar', () => {
    const result = execute(
      'indicator "T"\ncandle (open, high, low, close) as "Copy" { style: hollow, color: if close > open { green } else { red } }',
      [1, 2, 3],
    );
    const [candle] = result.outputs;
    expect(candle).toMatchObject({
      kind: 'candle',
      title: 'Copy',
      style: 'hollow',
    });
    expect(candle?.kind === 'candle' ? candle.close : []).toEqual([1, 2, 3]);
    expect(candle?.kind === 'candle' ? candle.colors.length : 0).toBe(3);
  });

  it('refuses a candle that is not four numbers', () => {
    expect(() => execute('indicator "T"\ncandle (open, high)', [1])).toThrow(
      'S020',
    );
  });
});

describe('gradient fill', () => {
  it('fades a band toward its lower edge', () => {
    const result = execute(
      'indicator "T"\nfill high to low { color: blue.alpha(0.4), fade: down }',
      [1, 2, 3],
    );
    expect(result.outputs[0]).toMatchObject({ kind: 'band', fade: 'down' });
  });
});
