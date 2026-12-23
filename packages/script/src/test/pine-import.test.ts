import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { execute, seriesOf, values } from './helpers';
import { importPine } from '../import/pine-import';

const errors = (script: string) =>
  analyze(script).diagnostics.filter((item) => item.severity === 'error');

describe('pine import', () => {
  it('translates a moving average crossover indicator', () => {
    const result = importPine(`//@version=5
indicator("MA Cross", overlay=true)
fast = input.int(9, "Fast", minval=1)
slow = input.int(21, "Slow")
src = input.source(close, "Source")
f = ta.ema(src, fast)
s = ta.sma(src, slow)
plot(f, "Fast", color=color.blue, linewidth=2)
plot(s, "Slow", color=color.new(color.red, 20))
plotshape(ta.crossover(f, s), style=shape.triangleup, location=location.belowbar, color=color.green)
alertcondition(ta.crossunder(f, s), "Down", "Crossed down")
`);
    expect(result.warnings).toEqual([]);
    expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual(
      [],
    );
    expect(result.script).toContain('param fast: int = 9');
    expect(result.script).toContain('show f as "Fast"');
    expect(result.script).toContain('alpha(red, 0.8)');
    expect(result.script).toContain('shape: "triangleUp"');
  });

  it('translates a strategy with conditions and exits', () => {
    const result = importPine(`//@version=5
strategy("S", overlay=true, initial_capital=5000, default_qty_type=strategy.percent_of_equity, default_qty_value=10)
rsiValue = ta.rsi(close, 14)
if ta.crossover(rsiValue, 30)
    strategy.entry("L", strategy.long)
if ta.crossunder(rsiValue, 70)
    strategy.entry("S", strategy.short)
strategy.exit("XL", "L", stop=low, limit=high)
strategy.close("S", when=rsiValue > 50)
`);
    expect(result.warnings).toEqual([]);
    expect(errors(result.script)).toEqual([]);
    expect(result.script).toContain('strategy "S"');
    expect(result.script).toContain('capital: 5000');
    expect(result.script).toContain('sizing: "percent"');
    expect(result.script).toContain('enter long when');
    expect(result.script).toContain('stop: low');
    expect(result.script).toContain('target: high');
  });

  it('turns var and reassignment into a stateful declaration', () => {
    const result = importPine(`//@version=5
indicator("Count")
var count = 0
if close > open
    count := count + 1
plot(count)
`);
    expect(result.warnings).toEqual([]);
    expect(result.script).toContain('let count = 0 then');
    expect(errors(result.script)).toEqual([]);
  });

  it('translates history, ternaries, tuples and functions', () => {
    const result = importPine(`//@version=5
indicator("Mix")
double(x) => x * 2
[macdLine, signalLine, hist] = ta.macd(close, 12, 26, 9)
up = close > close[1] ? 1 : 0
plot(double(macdLine))
plot(nz(signalLine) + up)
hline(0)
bgcolor(hist > 0 ? color.new(color.green, 80) : na)
`);
    expect(result.warnings).toEqual([]);
    expect(errors(result.script)).toEqual([]);
    expect(result.script).toContain('close.prev(1)');
  });

  it('maps request.security to a timeframe block', () => {
    const result = importPine(`//@version=5
indicator("HTF")
d = request.security(syminfo.tickerid, "D", close)
plot(d)
`);
    expect(errors(result.script)).toEqual([]);
    expect(result.script).toContain('on "1D"');
  });

  it('reports unsupported constructs instead of dropping them silently', () => {
    const result = importPine(`//@version=5
indicator("Loop")
total = 0.0
total := total + close
plot(total)
table.new(position.top_right, 1, 1)
`);
    expect(result.ok).toBe(false);
    expect(result.warnings.map((w) => w.message).join('\n')).toContain(
      "'table.new' is not supported",
    );
  });

  it('can print the result in python style', () => {
    const result = importPine(
      '//@version=5\nindicator("P")\nplot(ta.sma(close, 3), "M")\n',
      { style: 'python' },
    );
    expect(result.script).toContain('indicator(');
  });

  it('annotates a typed variable that starts as na', () => {
    const result = importPine(`//@version=5
strategy("T")
var float level = na
if close > open
    level := high
plot(level)
`);
    expect(result.script).toContain('let level_: number = none then');
    expect(errors(result.script)).toEqual([]);
  });

  it('keeps the reasons of skipped lines at the top of the script', () => {
    const result = importPine(
      '//@version=5\nindicator("L")\nfor i = 0 to 2\n    x = 1\nplot(close)\n',
    );
    expect(result.script.startsWith('// Pine line 3:')).toBe(true);
    expect(errors(result.script)).toEqual([]);
  });

  it('turns a for loop into a function that returns the accumulator', () => {
    const result = importPine(`//@version=5
indicator("Loop")
total = 0.0
for i = 0 to 2
    total := total + close[i]
plot(total)
`);
    expect(result.warnings).toEqual([]);
    expect(errors(result.script)).toEqual([]);
    const run = execute(result.script, [1, 2, 3, 4, 5]);
    expect(values(seriesOf(run.outputs, 0)).at(-1)).toBe(12);
  });

  it('supports conditions, break and several results in a loop', () => {
    const result = importPine(`//@version=5
indicator("Loop2")
up = 0
down = 0
for i = 0 to 3
    if close[i] > close[i + 1]
        up += 1
    else
        down += 1
plot(up - down)
`);
    expect(result.warnings).toEqual([]);
    expect(errors(result.script)).toEqual([]);
    const run = execute(result.script, [1, 2, 3, 4, 5, 6, 7]);
    expect(values(seriesOf(run.outputs, 0)).at(-1)).toBe(4);
  });

  it('translates a while loop', () => {
    const result = importPine(`//@version=5
indicator("W")
n = 0
while n < 5
    n += 1
plot(n)
`);
    expect(result.warnings).toEqual([]);
    expect(errors(result.script)).toEqual([]);
    const run = execute(result.script, [1, 2]);
    expect(values(seriesOf(run.outputs, 0)).at(-1)).toBe(5);
  });

  it('turns a switch expression into a chain of conditions', () => {
    const result = importPine(`//@version=5
indicator("Sw")
mode = input.int(2, "Mode")
r = switch mode
    1 => close
    2 => open
    => high
q = switch
    close > open => 1
    => 0
plot(r + q)
`);
    expect(result.warnings).toEqual([]);
    expect(errors(result.script)).toEqual([]);
    const run = execute(result.script, [5, 6]);
    expect(values(seriesOf(run.outputs, 0)).at(-1)).toBeGreaterThan(0);
  });

  it('translates arrays into lists', () => {
    const result = importPine(`//@version=5
indicator("Arr")
var prices = array.new_float(0)
array.push(prices, close)
if array.size(prices) > 3
    array.shift(prices)
avgValue = array.avg(prices)
first = array.get(prices, 0)
plot(avgValue + first)
`);
    expect(result.warnings).toEqual([]);
    expect(errors(result.script)).toEqual([]);
    const run = execute(result.script, [1, 2, 3, 4, 5]);
    expect(values(seriesOf(run.outputs, 0)).at(-1)).toBe(7);
  });

  it('supports the method style on arrays and generic constructors', () => {
    const result = importPine(`//@version=5
indicator("Arr2")
var values = array.new<float>()
values.push(close)
values.set(0, 10)
plot(values.get(0) + values.size())
`);
    expect(result.warnings).toEqual([]);
    expect(errors(result.script)).toEqual([]);
  });

  it('translates labels, lines and boxes into drawings', () => {
    const result = importPine(`//@version=5
indicator("Draw", overlay=true)
if close > open
    label.new(bar_index, high, "up", color=color.green, style=label.style_label_down, textcolor=color.white)
ln = line.new(bar_index[5], low[5], bar_index, low, color=color.red, extend=extend.right)
line.set_y2(ln, high)
box.new(bar_index - 3, high, bar_index, low, border_color=color.blue, bgcolor=color.new(color.blue, 80))
`);
    expect(result.warnings).toEqual([]);
    expect(errors(result.script)).toEqual([]);
    expect(result.script).toContain('draw note (time, high)');
    expect(result.script).toContain('draw box');
    expect(result.script).toContain('key: "ln"');
  });
});
