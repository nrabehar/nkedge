import { describe, expect, it } from 'vitest';

import { listProperties } from '../semantic/property-catalog';
import { diagnose, execute, failing, seriesOf, values } from './helpers';

const HEADER = 'indicator "T"\n';
const CLOSES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const series = (body: string, closes: readonly number[] = CLOSES) =>
  values(seriesOf(execute(HEADER + body, closes).outputs));

describe('memory on every bar', () => {
  const CLIMB = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  it('advances a built-in in a branch that is not taken', () => {
    const gated = series(
      'let late = close > 6\nshow if late { sma(close, 3) } else { 0 }',
      CLIMB,
    );
    const direct = series('show sma(close, 3)', CLIMB);
    expect(gated.slice(6)).toEqual(direct.slice(6));
    expect(gated[6]).toBe(6);
  });

  it('advances the right side of a logical operator', () => {
    const gated = series(
      'let late = close > 6\nshow if late && rising(close, 3) { 1 } else { 0 }',
      CLIMB,
    );
    expect(gated).toEqual([0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
  });

  it('advances a function that keeps memory', () => {
    const gated = series(
      'fn average(x: number) = sma(x, 3)\nlet late = close > 6\nshow if late { average(close) } else { 0 }',
      CLIMB,
    );
    expect(gated[6]).toBe(6);
  });

  it('keeps branches with assignments lazy', () => {
    const source =
      'fn pick(x: number) -> number {\n  let mut out = 0.0\n  if x > 6 {\n    out = sma(x, 3)\n  }\n  out\n}\nshow pick(close)';
    const result = series(source, CLIMB);
    expect(result[6]).not.toBe(6);
  });
});

describe('series equations', () => {
  it('shows a built-in series', () => {
    expect(series('show close')).toEqual(CLOSES);
  });

  it('evaluates arithmetic on series', () => {
    expect(series('show close * 2 + 1', [1, 2, 3])).toEqual([3, 5, 7]);
  });

  it('reads the past with prev', () => {
    expect(series('show close - close.prev', [1, 3, 6])).toEqual([null, 2, 3]);
    expect(series('show close.prev(2)', [1, 3, 6, 10])).toEqual([
      null,
      null,
      1,
      3,
    ]);
  });

  it('reads the past of a let', () => {
    expect(
      series('let gap = high - low\nshow gap.prev(1) ?? -1', [5, 6, 7]),
    ).toEqual([-1, 2, 2]);
  });

  it('defines state with a recurrence', () => {
    expect(
      series('let count = 0 then count.prev + 1\nshow count', [9, 9, 9, 9]),
    ).toEqual([0, 1, 2, 3]);
  });

  it('tracks a running maximum', () => {
    expect(
      series(
        'let peak = close then max(peak.prev, close)\nshow peak',
        [3, 1, 5, 4, 2, 6],
      ),
    ).toEqual([3, 3, 5, 5, 5, 6]);
  });

  it('builds a state machine with if expressions', () => {
    const source = `
      let up = close > close.prev
      let trend = 0 then if up { 1 } else if close < close.prev { -1 } else { trend.prev }
      show trend
    `;
    expect(series(source, [1, 2, 2, 1, 1, 3])).toEqual([0, 1, 1, -1, -1, 1]);
  });

  it('treats none as a missing value with ?? as default', () => {
    expect(series('show none ?? close', [4, 5])).toEqual([4, 5]);
    expect(series('show close.prev ?? 0', [4, 5])).toEqual([0, 4]);
  });

  it('unpacks tuples', () => {
    const [line] = [
      series('let (m, s, h) = macd(close, 3, 6, 2)\nshow m - s - h'),
    ];
    expect(line?.every((value) => value === 0 || value === null)).toBe(true);
  });
});

describe('functions, pipes and methods', () => {
  it('defines and calls functions', () => {
    expect(series('fn double(x) = x * 2\nshow double(close)', [1, 2])).toEqual([
      2, 4,
    ]);
  });

  it('supports block bodies with loops and mutable locals', () => {
    const source = `
      fn total(n: int) -> number {
        let mut sum = 0
        for i = 1 to n { sum += i }
        return sum
      }
      show total(4)
    `;
    expect(series(source, [0, 0])).toEqual([10, 10]);
  });

  it('breaks and continues loops', () => {
    const source = `
      fn f() -> number {
        let mut sum = 0
        for i = 1 to 10 {
          if i == 3 { continue }
          if i == 6 { break }
          sum += i
        }
        return sum
      }
      show f()
    `;
    expect(series(source, [0])).toEqual([12]);
  });

  it('pipes values into functions', () => {
    expect(series('show close |> sma(2)', [2, 4, 6])).toEqual([null, 3, 5]);
  });

  it('calls functions as methods on a value', () => {
    expect(series('show close.sma(2)', [2, 4, 6])).toEqual([null, 3, 5]);
    expect(series('fn double(x) = x * 2\nshow close.double()', [2, 4])).toEqual(
      [4, 8],
    );
  });

  it('keeps separate state for each call of a function', () => {
    const source = `
      fn smooth(x, n: int) = sma(x, n)
      show smooth(close, 2)
      show smooth(close, 3)
    `;
    const result = execute(HEADER + source, [3, 6, 9, 12]);
    expect(values(seriesOf(result.outputs, 0))).toEqual([null, 4.5, 7.5, 10.5]);
    expect(values(seriesOf(result.outputs, 1))).toEqual([null, null, 6, 9]);
  });

  it('accepts named arguments in any order', () => {
    expect(series('show clamp(high: 5, value: 9, low: 1)', [0])).toEqual([5]);
  });

  it('formats text', () => {
    expect(series('show len("ab" + fmt(close, "0.0"))', [2])).toEqual([5]);
  });
});

describe('parameters', () => {
  it('uses the default value', () => {
    expect(series('param n: int = 2\nshow close.sma(n)', [2, 4, 6])).toEqual([
      null,
      3,
      5,
    ]);
  });

  it('applies overrides and clamps them', () => {
    const source =
      HEADER + 'param n: int = 2 { min: 1, max: 3 }\nshow close.sma(n)';
    const result = execute(source, [2, 4, 6, 8], { params: { n: 99 } });
    expect(result.params['n']).toBe(3);
    expect(values(seriesOf(result.outputs))).toEqual([null, null, 4, 6]);
  });

  it('selects a price source', () => {
    const source = HEADER + 'param src: source = close\nshow src';
    const result = execute(source, [5, 6], { params: { src: 'high' } });
    expect(values(seriesOf(result.outputs))).toEqual([6, 7]);
  });

  it('supports choices', () => {
    const source = `param mode = "fast" { options: ["fast", "slow"] }\nshow if mode == "fast" { 1 } else { 2 }`;
    expect(series(source, [0])).toEqual([1]);
    const result = execute(HEADER + source, [0], { params: { mode: 'slow' } });
    expect(values(seriesOf(result.outputs))).toEqual([2]);
  });
});

describe('outputs', () => {
  it('records series properties', () => {
    const result = execute(
      HEADER + 'show close as "Close" { color: red, width: 3, style: step }',
      [1, 2],
    );
    const output = seriesOf(result.outputs);
    expect(output).toMatchObject({ title: 'Close', width: 3, style: 'step' });
    expect(output.color).toBe(0xf23645ff);
  });

  it('colors each bar from an expression', () => {
    const result = execute(
      HEADER + 'show close { color: if close > 1 { green } else { red } }',
      [1, 2],
    );
    expect(seriesOf(result.outputs).colors).toEqual([0xf23645ff, 0x089981ff]);
  });

  it('uses the title as the alert message unless one is written', () => {
    const source = `
      alert when close > 2 as "Plain"
      alert when close > 2 as "Fixed" { message: "Breakout" }
      alert when close > 2 as "Live" { message: "Close is " + fmt(close, "0.0") }
    `;
    const result = execute(HEADER + source, [1, 2, 3, 4]);
    expect(
      result.alerts.map((alert) => [alert.title, alert.bar, alert.message]),
    ).toEqual([
      ['Plain', 2, 'Plain'],
      ['Fixed', 2, 'Breakout'],
      ['Live', 2, 'Close is 3.0'],
      ['Plain', 3, 'Plain'],
      ['Fixed', 3, 'Breakout'],
      ['Live', 3, 'Close is 4.0'],
    ]);
  });

  it('records levels, bands, shades, marks and alerts', () => {
    const source = `
      level 70 as "Overbought" { style: dotted }
      fill high to low { color: blue.alpha(0.1) }
      shade when close > 2
      mark when close > 2 { shape: arrowUp, place: below, text: "Up" }
      alert when close > 2 as "Above two"
    `;
    const result = execute(HEADER + source, [1, 2, 3, 4]);
    const kinds = result.outputs.map((output) => output.kind);
    expect(kinds).toEqual(['level', 'band', 'shade', 'mark']);
    const [level, band, shade, mark] = result.outputs;
    expect(level).toMatchObject({
      price: 70,
      style: 'dotted',
      title: 'Overbought',
    });
    expect(band?.kind === 'band' && band.color).toBe(0x2962ff1a);
    expect(shade?.kind === 'shade' && shade.active).toEqual([
      false,
      false,
      true,
      true,
    ]);
    expect(mark).toMatchObject({
      bars: [2, 3],
      shape: 'arrowUp',
      place: 'below',
      text: 'Up',
    });
    expect(result.alerts.map((alert) => [alert.bar, alert.message])).toEqual([
      [2, 'Above two'],
      [3, 'Above two'],
    ]);
  });
});

describe('diagnostics', () => {
  it('rejects unknown names and functions', () => {
    expect(diagnose(HEADER + 'show nope')).toContain('error:S001');
    expect(diagnose(HEADER + 'show nope(close)')).toContain('error:S001');
  });

  it('requires a header', () => {
    expect(failing('show close')).toBe(true);
  });

  it('reports a length that changes from bar to bar', () => {
    const messages = diagnose(HEADER + 'show sma(close, 3 + close)');
    expect(messages).toContain('error:S020');
  });

  it('requires lengths to be fixed for the whole run', () => {
    expect(
      diagnose(HEADER + 'let n = toInt(close)\nshow sma(close, n)'),
    ).toContain('error:S040');
  });

  it('tracks fixedness through functions', () => {
    const source =
      HEADER + 'fn avg2(x, n: int) = sma(x, n)\nshow avg2(close, toInt(close))';
    expect(diagnose(source)).toContain('error:S040');
    expect(
      failing(HEADER + 'fn avg2(x, n: int) = sma(x, n)\nshow avg2(close, 5)'),
    ).toBe(false);
  });

  it('forbids reading a series inside its own definition without prev', () => {
    expect(diagnose(HEADER + 'let x = 0 then x + 1\nshow x')).toContain(
      'error:S021',
    );
  });

  it('forbids mutable variables at the top level', () => {
    expect(diagnose(HEADER + 'let mut x = 1\nshow x')).toContain('error:S013');
  });

  it('forbids reassigning immutable variables', () => {
    expect(
      diagnose(HEADER + 'fn f() { let a = 1\n a = 2\n return a }\nshow f()'),
    ).toContain('error:S015');
  });

  it('forbids statements that do not belong at the top level', () => {
    expect(diagnose(HEADER + 'for i = 0 to 3 { }')).toContain('error:S010');
  });

  it('checks types', () => {
    expect(diagnose(HEADER + 'show "a" * 2')).toContain('error:S020');
    expect(diagnose(HEADER + 'show close > "a"')).toContain('error:S020');
    expect(diagnose(HEADER + 'shade when close')).toContain('error:S020');
  });

  it('validates property names and values', () => {
    expect(diagnose(HEADER + 'show close { colour: red }')).toContain(
      'error:S046',
    );
    expect(diagnose(HEADER + 'show close { style: wavy }')).toContain(
      'error:S047',
    );
    expect(diagnose(HEADER + 'show close { width: close }')).toContain(
      'error:S040',
    );
  });

  it('checks arguments', () => {
    expect(diagnose(HEADER + 'show sma(close)')).toContain('error:S030');
    expect(diagnose(HEADER + 'show sma(close, 3, 4)')).toContain('error:S030');
    expect(diagnose(HEADER + 'show sma(close, size: 3)')).toContain(
      'error:S030',
    );
  });

  it('does not warn when a condition only picks between two values', () => {
    expect(
      diagnose(HEADER + 'show if close > 1 { sma(close, 2) } else { 0 }'),
    ).not.toContain('warning:S050');
    expect(
      diagnose(HEADER + 'show close > 1 && rising(close, 2)'),
    ).not.toContain('warning:S050');
  });

  it('warns when memory-keeping functions sit in a loop', () => {
    expect(
      diagnose(
        HEADER +
          'fn total(x: number) -> number {\n  let mut sum = 0.0\n  for i = 0 to 2 {\n    sum += sma(x, 2)\n  }\n  sum\n}\nshow total(close)',
      ),
    ).toContain('warning:S050');
  });

  it('forbids recursion', () => {
    expect(diagnose(HEADER + 'fn f(x) = f(x)\nshow f(1)')).toContain(
      'error:S031',
    );
  });

  it('requires a type for none', () => {
    expect(diagnose(HEADER + 'let x = none\nshow 1')).toContain('error:S005');
  });

  it('reports syntax problems from the parser', () => {
    expect(failing(HEADER + 'let = 1')).toBe(true);
  });
});

describe('runtime safety', () => {
  it('stops runaway loops', () => {
    const source = `
      fn spin() -> number {
        let mut x = 0
        while true { x += 1 }
        return x
      }
      show spin()
    `;
    const result = execute(HEADER + source, [1], { maxLoopIterations: 1000 });
    expect(result.error?.code).toBe('R001');
  });
});

const names = (scope: string) => listProperties(scope).map((item) => item.name);

describe('property catalog', () => {
  it('lists the properties each statement accepts', () => {
    expect(names('draw:note')).toEqual(
      expect.arrayContaining(['text', 'fill', 'border', 'detail', 'place']),
    );
    expect(names('enter')).toEqual(
      expect.arrayContaining(['stop', 'risk', 'breakeven', 'hold']),
    );
    expect(names('header:strategy')).toContain('pyramiding');
    expect(names('param:int')).toContain('min');
    expect(names('nonsense')).toEqual([]);
    expect(
      listProperties('draw:note').find((item) => item.name === 'place')?.values,
    ).toContain('above');
  });
});
