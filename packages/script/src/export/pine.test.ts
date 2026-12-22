import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { exportPine } from './pine';

const HEADER = 'indicator "T"\n';

const pine = (source: string) => exportPine(analyze(source));

const body = (source: string): string[] =>
  pine(HEADER + source)
    .code.split('\n')
    .slice(3)
    .filter((line) => line !== '');

const balanced = (code: string): boolean => {
  let depth = 0;
  for (const char of code) {
    if (char === '(' || char === '[') depth += 1;
    if (char === ')' || char === ']') depth -= 1;
    if (depth < 0) return false;
  }
  return depth === 0;
};

describe('alert messages', () => {
  it('writes a fixed message into the alert condition', () => {
    const lines = body(
      'alert when close > open as "Up" { message: "Bar closed up" }',
    );
    expect(lines).toContain(
      'alertcondition(close > open, title="Up", message="Bar closed up")',
    );
  });

  it('turns a live message into an alert call', () => {
    const lines = body(
      'alert when close > open as "Up" { message: "Close " + fmt(close, "0.00") }',
    );
    const index = lines.findIndex((line) => line.startsWith('if close > open'));
    expect(index).toBeGreaterThanOrEqual(0);
    expect(lines[index + 1]).toMatch(
      /^ {4}alert\(.*str\.tostring\(close.*alert\.freq_once_per_bar_close\)$/,
    );
  });
});

const FULL = `indicator "Bands + RSI" { overlay: true, short: "BR" }

param length: int = 20 { min: 1, max: 200, group: "Core" }
param mult = 2.0 { min: 0.1, step: 0.1 }
param src: source = close
param up: color = #26A69A
param mode = "fast" { options: ["fast", "slow"] }

let (mid, upper, lower) = bollinger(src, length, mult)
let strength = rsi(close, 14)
let hot = strength > 70 && close > upper
let rise = crossover(close, mid)
let drop = crossunder(close, mid)
let trend = 0 then if rise { 1 } else if drop { -1 } else { trend.prev }
let width = (upper - lower) / mid * 100

fn gap(a, b = 1) = if a > b { a - b } else { 0 }

show mid as "Basis" { color: blue, width: 2 }
show upper as "Upper" { color: up.alpha(0.5), style: step }
fill upper to lower { color: blue.alpha(0.1) }
level 70 as "Hot" { style: dotted, color: gray }
shade when trend == 1 { color: green.alpha(0.05) }
mark when hot { shape: arrowDown, place: above, text: "Hot" }
alert when hot as "RSI hot above band"
show gap(close, mid) ?? 0
show close.prev(2) - trend.prev
`;

const FULL_EXPECTED = `//@version=6
indicator("Bands + RSI", shorttitle="BR", overlay=true)

length = input.int(20, "length", minval=1, maxval=200, group="Core")
mult = input.float(2.0, "mult", minval=0.1, step=0.1)
src = input.source(close, "src")
up = input.color(#26A69A, "up")
mode = input.string("fast", "mode", options=["fast", "slow"])
[mid, upper, lower] = ta.bb(src, length, mult)
strength = ta.rsi(close, 14)
hot = strength > 70 and close > upper
rise = ta.crossover(close, mid)
drop = ta.crossunder(close, mid)
trend = bar_index == 0 ? 0 : (rise ? 1 : drop ? -1 : trend[1])
width = (upper - lower) / mid * 100
gap(a, b) =>
    a > b ? a - b : 0

plot(mid, title="Basis", color=color.blue, linewidth=2)
plot(upper, title="Upper", color=color.new(up, 50), style=plot.style_stepline)
_p1 = plot(upper, display=display.none, editable=false)
_p2 = plot(lower, display=display.none, editable=false)
fill(_p1, _p2, title="upper", color=#2962FF1A)
hline(70, title="Hot", color=color.gray, linestyle=hline.style_dotted)
bgcolor(trend == 1 ? #0899810D : na, title="Shade")
plotshape(hot, title="Mark", style=shape.arrowdown, location=location.abovebar, text="Hot")
alertcondition(hot, title="RSI hot above band", message="RSI hot above band")
plot(nz(gap(close, mid), 0), title="Series 8")
plot(close[2] - trend[1], title="Series 9")
`;

describe('pine export', () => {
  it('exports a complete indicator', () => {
    const result = pine(FULL);
    expect(result.diagnostics).toEqual([]);
    expect(result.code).toBe(FULL_EXPECTED);
    expect(balanced(result.code)).toBe(true);
  });

  it('refuses scripts that have errors', () => {
    const result = pine(HEADER + 'show nope');
    expect(result.code).toBe('');
    expect(result.diagnostics[0]?.code).toBe('E000');
  });

  it('declares strategies and rejects libraries', () => {
    expect(pine('strategy "S"\nshow close').code).toContain(
      'strategy("S", overlay=true, initial_capital=10000.0',
    );
    const library = pine(
      'library "Pencil"\nexport fn twice(x: number) -> number { x * 2 }\nfn hidden(x: number) -> number { x }',
    );
    expect(library.code).toContain('library("Pencil")');
    expect(library.code).toContain('export twice(float x) =>');
    expect(library.code).toContain('\nhidden(x) =>');
  });

  it('keeps memory-keeping calls out of conditional branches', () => {
    const lines = body('show if close > open { sma(close, 3) } else { 0 }');
    expect(lines).toEqual([
      '_t1 = ta.sma(close, 3)',
      'plot(close > open ? _t1 : 0, title="Series 1")',
    ]);
  });

  it('keeps them out of the right side of logical operators', () => {
    const lines = body('shade when close > open && rsi(close, 5) > 50');
    expect(lines[0]).toBe('_t1 = ta.rsi(close, 5)');
    expect(lines[1]).toContain('close > open and _t1 > 50');
  });

  it('colors bars with barcolor', () => {
    expect(body('paintbar when close > open')[0]).toContain(
      'barcolor(close > open ?',
    );
  });

  it('stores the history of computed expressions in a variable', () => {
    expect(body('show (high - low).prev')).toEqual([
      '_t1 = high - low',
      'plot(_t1[1], title="Series 1")',
    ]);
    expect(body('show sma(close, 3).prev(2)')).toEqual([
      'plot(ta.sma(close, 3)[2], title="Series 1")',
    ]);
  });

  it('turns multi-statement if expressions into if blocks', () => {
    const source = `
      fn pick(a) {
        let mut x = 0
        if a > 1 {
          x = 2
        }
        x
      }
      show pick(close)
    `;
    const lines = body(source);
    expect(lines).toContain('pick(a) =>');
    expect(lines).toContain('    x = 0');
    expect(lines).toContain('    if a > 1');
    expect(lines).toContain('        x := 2');
  });

  it('exports loops inside functions', () => {
    const source = `
      fn total(n: int) -> number {
        let mut sum = 0
        for i = 1 to n by 2 { sum += i }
        return sum
      }
      show total(5)
    `;
    expect(body(source)).toEqual([
      'total(n) =>',
      '    sum = 0',
      '    for i = 1 to n by 2',
      '        sum += i',
      '    sum',
      'plot(total(5), title="Series 1")',
    ]);
  });

  it('reports early returns', () => {
    const result = pine(
      HEADER + 'fn f(a) {\n if a > 1 { return 1 }\n return 2\n}\nshow f(close)',
    );
    expect(result.diagnostics.map((item) => item.code)).toContain('E300');
  });

  it('reports levels that Pine cannot draw', () => {
    expect(pine(HEADER + 'level close').diagnostics[0]?.code).toBe('E000');
    expect(pine(HEADER + 'level symbol.tick').diagnostics[0]?.code).toBe(
      'E200',
    );
  });

  it('avoids Pine reserved names', () => {
    expect(body('let line = close\nshow line')).toEqual([
      'line_ = close',
      'plot(line_, title="line")',
    ]);
  });

  it('converts numbers to text in concatenations', () => {
    expect(body('let label = "x" + close\nshow len(label)')[0]).toBe(
      'label_ = "x" + str.tostring(close)',
    );
  });

  it('maps market values and symbol information', () => {
    expect(body('show mid + typical + barIndex')[0]).toContain(
      'hl2 + hlc3 + bar_index',
    );
    expect(body('show len(symbol.ticker) + frame.seconds')[0]).toContain(
      'str.length(syminfo.ticker) + timeframe.in_seconds()',
    );
  });

  it('maps the default operator, clamp and latest', () => {
    expect(body('show clamp(close, 1, 2)')[0]).toContain(
      'math.min(math.max(close, 1), 2)',
    );
    expect(body('show latest(close, when: close > open)')[0]).toContain(
      'ta.valuewhen(close > open, close, 0)',
    );
    expect(body('show close.prev ?? 0')[0]).toContain('nz(close[1], 0)');
  });

  it('keeps opacity expressions that are not constant', () => {
    expect(
      body('param a = 0.5\nshow close { color: red.alpha(a) }').at(-1),
    ).toContain('color.new(color.red, (1 - a) * 100)');
  });
});
