import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { toPythonStyle } from '../convert';
import { run } from '../runtime/run';
import type { Candle } from '../runtime/value';
import { detectStyle } from './lexer';
import { parse } from './parse';
import { tokenize } from './tokenize';

const texts = (source: string): string[] =>
  tokenize(source).tokens.map((token) =>
    token.kind === 'newline' ? 'NL' : token.text,
  );

const codes = (source: string): string[] =>
  parse(source).diagnostics.map((item) => item.code);

const HEADER = 'indicator("T")\n';

describe('source style', () => {
  it('is Python when the header is a call', () => {
    expect(detectStyle('indicator("A")')).toBe('python');
    expect(detectStyle('# note\n\nstrategy("A", overlay=True)')).toBe('python');
    expect(detectStyle('indicator "A"')).toBe('classic');
    expect(detectStyle('// note\nindicator "A" { overlay: true }')).toBe(
      'classic',
    );
  });
});

describe('python layout', () => {
  it('opens and closes blocks by indentation', () => {
    expect(texts('indicator("T")\nif a:\n    b\n    c\nd')).toEqual([
      'indicator',
      '(',
      'T',
      ')',
      'NL',
      'if',
      'a',
      ':',
      '{',
      'b',
      'NL',
      'c',
      'NL',
      '}',
      'NL',
      'd',
      '',
    ]);
  });

  it('keeps else attached to its block', () => {
    expect(texts('indicator("T")\nif a:\n    b\nelse:\n    c')).toEqual([
      'indicator',
      '(',
      'T',
      ')',
      'NL',
      'if',
      'a',
      ':',
      '{',
      'b',
      'NL',
      '}',
      'else',
      ':',
      '{',
      'c',
      '}',
      '',
    ]);
  });

  it('ignores indentation inside brackets and after a trailing comma', () => {
    const tokens = texts(
      'indicator("T")\nx = f(a,\n        b)\nshow x,\n      color=red',
    );
    expect(tokens.filter((item) => item === '{' || item === '}')).toEqual([]);
  });

  it('reads # as a comment unless it is a color', () => {
    expect(
      texts('indicator("T")  # why\nx = #2962FF # blue\ny = #abc'),
    ).toEqual([
      'indicator',
      '(',
      'T',
      ')',
      'NL',
      'x',
      '=',
      '2962FF',
      'NL',
      'y',
      '=',
      'abc',
      '',
    ]);
    expect(texts('indicator("T")\n# #fade is a comment\nx = 1')).toEqual([
      'indicator',
      '(',
      'T',
      ')',
      'NL',
      'x',
      '=',
      '1',
      '',
    ]);
  });

  it('reports bad indentation', () => {
    expect(codes(`${HEADER}x = 1\n    y = 2`)).toContain('L006');
    expect(codes(`${HEADER}if a:\n        b\n    c`)).toContain('L006');
  });
});

describe('python parser', () => {
  it('reads inputs, series and plots', () => {
    const analysis = analyze(
      `${HEADER}length: int = input(14, min=2, max=200, label="Length")\nvalue = sma(close, length)\nshow value as "Mean", color=#2962FF, width=2`,
    );
    expect(analysis.diagnostics).toEqual([]);
    expect(analysis.params.map((item) => item.name)).toEqual(['length']);
  });

  it('turns the first assignment into a declaration and the next into a mutation', () => {
    const analysis = analyze(
      `${HEADER}def total(x, n):\n    sum = 0.0\n    for i in range(1, n + 1):\n        sum += x\n    sum = sum + 1\n    return sum\nshow total(close, 3)`,
    );
    expect(analysis.diagnostics).toEqual([]);
  });

  it('supports ternaries, elif chains and not/and/or', () => {
    const analysis = analyze(
      `${HEADER}a = 1 if close > open else -1 if close < open else 0\nb = not close > open and a != 0 or a == 1\nshow a + (1 if b else 0)`,
    );
    expect(analysis.diagnostics).toEqual([]);
  });

  it('counts loops the Python way', () => {
    const source = `${HEADER}def f(x):\n    t = 0.0\n    for i in range(0, 3):\n        t += i\n    for j in range(3, 0, -1):\n        t += j\n    return t\nshow f(close)`;
    const candles: Candle[] = [
      { time: 0, open: 1, high: 1, low: 1, close: 1, volume: 1 },
    ];
    const result = run(analyze(source), candles);
    expect(result.error).toBeUndefined();
    const line = result.outputs[0];
    expect(line?.kind === 'series' ? line.values[0] : undefined).toBe(
      0 + 1 + 2 + (3 + 2 + 1),
    );
  });

  it('runs a multi-timeframe block and a recurrence', () => {
    const analysis = analyze(
      `${HEADER}count = 0 then count.prev + 1\ntrend = on "1D":\n    e = ema(close, 3)\n    e\nshow count`,
    );
    expect(analysis.diagnostics).toEqual([]);
  });

  it('points classic words out', () => {
    expect(codes(`${HEADER}let x = 1`)).toContain('P020');
    expect(codes(`${HEADER}param x = 1`)).toContain('P020');
    expect(codes(`${HEADER}fn f(x) = x`)).toContain('P020');
  });

  it('asks for a default value in input', () => {
    expect(codes(`${HEADER}x = input(min=1)`)).toContain('P021');
  });

  it('accepts one-line suites', () => {
    const analysis = analyze(
      `${HEADER}def twice(x): return x * 2\nshow twice(close)`,
    );
    expect(analysis.diagnostics).toEqual([]);
  });

  it('reports a missing block', () => {
    expect(codes(`${HEADER}if close > open:\nshow close`)).not.toEqual([]);
  });
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const tailValue = (body: unknown): void => {
  if (!isRecord(body) || !Array.isArray(body.statements)) return;
  const last: unknown = body.statements[body.statements.length - 1];
  if (isRecord(last) && last.kind === 'return' && last.value) {
    body.statements[body.statements.length - 1] = {
      kind: 'expressionStatement',
      expression: last.value,
    };
  }
};

const strip = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(strip);
  if (!isRecord(value)) return value;
  const copy: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (['id', 'span', 'keySpan', 'propertySpan', 'mutable'].includes(key))
      continue;
    copy[key] = strip(item);
  }
  if (copy.kind === 'function') tailValue(copy.body);
  return copy;
};

const CORPUS: Record<string, string> = {
  indicator: `indicator "RSI" { overlay: false, precision: 2 }
param length: int = 14 { min: 2, max: 200, label: "Length" }
param src = close
let value = rsi(src, length)
let (a, b) = bollinger(close, 20, 2.0)
show value as "RSI" { color: #7E57C2, width: 2 }
level 70 { color: gray, style: dashed }
fill a to b { color: #2962FF14 }
alert when crossover(value, 70) as "Overbought"
mark when crossunder(value, 30) as "Oversold" { shape: arrowUp }
`,
  functions: `indicator "F"
fn weighted(x, n: int = 3) -> number {
  let mut total = 0.0
  for i = 1 to n { total += x * i }
  for j = 10 to 0 by -2 { total -= j }
  for k = 0 to n * 2 + 1 { total += k }
  for v in [1, 2, 3] { total += v }
  for i, v in [1, 2, 3] { total += v * i }
  while total > 100 { total = total / 2
    if total < 10 { break } else { continue } }
  total / n
}
fn clamp(x, lo, hi) = if x < lo { lo } else if x > hi { hi } else { x }
export fn shifted(x, n: int = 1) = x.prev(n)
show weighted(close, 4) + clamp(open, 1, 2)
`,
  logic: `indicator "L"
let a = !(close > open) && close > 1 || open != 3
let b = (close > open) == (open > 1)
let c = !a == b
let d = close ?? 1
let e = -close + +open * (1 + 2) / 3 % 4
let f = if a { 1 } else { 2 }
let g = close |> sma(5) |> ema(3)
let h = [1, 2, 3]
let t = (1, "two", #FF0000, none, true)
show e
`,
  strategy: `strategy "S" { capital: 10000, commission: 0.05, size: 100 }
param shorts = false { label: "Trade short" }
let risk = atr(14) * 2
enter long when crossover(close, open) as "Long" { stop: if risk > 0 { close - risk } else { none }, target: close + risk, limit: close - 1, expire: 3 }
enter short when crossunder(close, open) && shorts { size: 50 }
cancel long when close < open
exit long when close < open
exit when high > 200
`,
  timeframe: `indicator "M"
param tf = "4H" { options: ["1H", "4H"] }
let trend = on tf { ema(close, 20) }
let live = on "1D" live {
  let e = ema(close, 3)
  e
}
let count = 0 then count.prev + 1
show trend
show live
`,
  tool: `tool "Line"
anchor p1
anchor p2
param stroke: color = #2962FF { label: "Color" }
draw line p1 to p2 when true as "Line" { color: stroke, width: 2 }
draw box p1 to p2 { fill: #2962FF22 }
draw note p1 { text: "hi" }
`,
};

describe('python printer', () => {
  for (const [name, source] of Object.entries(CORPUS)) {
    it(`round-trips ${name}`, () => {
      const classic = parse(source);
      expect(classic.diagnostics).toEqual([]);
      const text = toPythonStyle(source);
      const python = parse(text);
      expect(python.style).toBe('python');
      expect(python.diagnostics).toEqual([]);
      expect(strip(python.program)).toEqual(strip(classic.program));
      expect(toPythonStyle(text)).toBe(text);
    });

    it(`keeps the analysis of ${name}`, () => {
      const classic = analyze(source);
      const python = analyze(toPythonStyle(source));
      const summary = (items: typeof classic.diagnostics) =>
        items.map((item) => `${item.severity}:${item.code}`);
      expect(summary(python.diagnostics)).toEqual(summary(classic.diagnostics));
    });
  }

  it('refuses names declared twice in one function', () => {
    expect(() =>
      toPythonStyle('indicator "T"\nlet x = 1\nlet x = 2\nshow x'),
    ).toThrow('declared twice');
  });

  it('refuses loop steps it cannot place', () => {
    expect(() =>
      toPythonStyle(
        'indicator "T"\nparam s = 2\nlet mut t = 0\nfor i = 1 to 5 by s { t += i }\nshow t',
      ),
    ).toThrow('step');
  });

  it('keeps Python sources as they are', () => {
    const source = 'indicator("T")\nshow close\n';
    expect(toPythonStyle(source)).toBe(source);
  });
});
