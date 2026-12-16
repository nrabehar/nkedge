import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { run } from '../runtime/run';
import type { SeriesOutput } from '../runtime/outputs';
import type { Candle } from '../runtime/value';
import { simulate, type SimBars } from '../test/mql5-sim';
import { exportMql5 } from './mql5';

const HEADER = 'indicator "T"\n';

const candles = (count: number): Candle[] => {
  let seed = 12345;
  const random = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  let price = 100;
  const result: Candle[] = [];
  for (let index = 0; index < count; index += 1) {
    const open = price;
    const close = open + (random() - 0.5) * 4;
    const high = Math.max(open, close) + random() * 1.5;
    const low = Math.min(open, close) - random() * 1.5;
    result.push({
      time: Date.UTC(2026, 0, 1) + index * 3_600_000,
      open,
      high,
      low,
      close,
      volume: Math.round(1000 + random() * 500),
    });
    price = close;
  }
  return result;
};

const BARS = candles(240);

const toSim = (items: readonly Candle[]): SimBars => ({
  time: items.map((item) => item.time / 1000),
  open: items.map((item) => item.open),
  high: items.map((item) => item.high),
  low: items.map((item) => item.low),
  close: items.map((item) => item.close),
  volume: items.map((item) => item.volume),
});

const EMPTY = 1.7976931348623157e308;

const same = (a: number, b: number): boolean => {
  if (Number.isNaN(a) && Number.isNaN(b)) return true;
  if (Number.isNaN(a) || Number.isNaN(b)) return false;
  return Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
};

const tamper = (body: string, from: string, to: string): number => {
  const analysis = analyze(HEADER + body);
  const code = exportMql5(analysis).code;
  expect(code).toContain(from);
  const result = simulate(code.replace(from, to), toSim(BARS));
  const expected = run(analysis, BARS, {
    symbol: { timeframeSeconds: 3600 },
  }).outputs.filter((item): item is SeriesOutput => item.kind === 'series');
  const buffer = result.buffers[0] ?? [];
  return (expected[0]?.values ?? []).findIndex(
    (value, bar) =>
      !same(
        value,
        buffer[bar] === EMPTY ? Number.NaN : (buffer[bar] ?? Number.NaN),
      ),
  );
};

const compare = (
  body: string,
  overrides: Record<string, string | number | boolean> = {},
  simulated: Record<string, string | number | boolean> = overrides,
): void => {
  const analysis = analyze(HEADER + body);
  const errors = analysis.diagnostics.filter(
    (item) => item.severity === 'error',
  );
  expect(errors.map((item) => item.message)).toEqual([]);
  const expected = run(analysis, BARS, {
    params: overrides,
    symbol: { timeframeSeconds: 3600 },
  }).outputs.filter((item): item is SeriesOutput => item.kind === 'series');
  const exported = exportMql5(analysis);
  expect(
    exported.diagnostics
      .filter((item) => item.severity === 'error')
      .map((item) => item.message),
  ).toEqual([]);
  const result = simulate(exported.code, toSim(BARS), simulated);
  expect(result.buffers.length).toBeGreaterThanOrEqual(expected.length);
  expected.forEach((output, position) => {
    const buffer = (result.buffers[position] ?? []).map((value) =>
      value === EMPTY ? Number.NaN : value,
    );
    const mismatch = output.values.findIndex(
      (value, bar) => !same(value, buffer[bar] ?? Number.NaN),
    );
    expect(output.values.some((value) => !Number.isNaN(value))).toBe(true);
    expect(
      mismatch,
      `${body.trim()} -> series ${String(position)} differs at bar ${String(mismatch)}: runtime ${String(output.values[mismatch])} vs mql5 ${String(buffer[mismatch])}`,
    ).toBe(-1);
  });
};

describe('indicators match the runtime', () => {
  const cases: readonly string[] = [
    'show sma(close, 5)',
    'show ema(close, 9)',
    'show wilder(close, 7)',
    'show wma(close, 6)',
    'show hma(close, 9)',
    'show vwma(close, 5)',
    'show highest(high, 5)',
    'show lowest(low, 5)',
    'show highestBar(high, 6)',
    'show lowestBar(low, 6)',
    'show change(close)',
    'show change(close, 3)',
    'show rate(close, 2)',
    'show stdev(close, 5)',
    'show stdev(close, 5, false)',
    'show linreg(close, 7)',
    'show linreg(close, 7, 2)',
    'show spread(close, 5)',
    'show rsi(close, 14)',
    'show atr(14)',
    'show cci(close, 10)',
    'show stoch(close, high, low, 14)',
    'show mfi(typical, 14, volume)',
    'let (a, b, c) = macd(close, 12, 26, 9)\nshow a\nshow b\nshow c',
    'let (m, u, l) = bollinger(close, 20, 2)\nshow m\nshow u\nshow l',
    'let (v, d) = supertrend(3, 10)\nshow v\nshow d',
    'show psar(0.02, 0.02, 0.2)',
    'show psar()',
    'show running(volume)',
    'show obv()',
    'show vwap(typical)',
    'show latest(close, crossover(close, sma(close, 5)))',
    'show latest(close, crossover(close, sma(close, 5)), 1)',
    'show barsSince(crossunder(close, sma(close, 5)))',
    'show if crossover(close, sma(close, 8)) { 1 } else { 0 }',
    'show if crosses(close, sma(close, 8)) { 1 } else { 0 }',
    'show if rising(close, 3) { 1 } else { 0 }',
    'show if falling(close, 3) { 1 } else { 0 }',
    'show pivotHigh(high, 2, 2)',
    'show pivotLow(low, 3, 1)',
    'show carry(pivotHigh(high, 2, 2))',
    'show sum(close, 4)',
    'show trueRange',
    'show mid\nshow typical\nshow average\nshow weighted',
    'show barIndex\nshow time',
  ];
  it.each(cases)('%s', (body) => {
    compare(body);
  });
});

describe('the comparison harness', () => {
  it('detects a wrong helper', () => {
    expect(
      tamper(
        'show sma(close, 5)',
        'return total / len;',
        'return total / (len + 1);',
      ),
    ).toBeGreaterThanOrEqual(0);
  });

  it('accepts an untouched helper', () => {
    expect(
      tamper(
        'show sma(close, 5)',
        'return total / len;',
        'return total / len;',
      ),
    ).toBe(-1);
  });
});

describe('language features match the runtime', () => {
  it('reads params and source params', () => {
    compare(
      'param n: int = 7\nparam src: source = close\nshow sma(src, n)\nshow src - n',
      { n: 11, src: 'mid' },
      { n: 11, src: 5 },
    );
  });

  it('runs recurrences', () => {
    compare(
      'let cum = 0.0 then cum.prev + close\nlet up = crossover(close, sma(close, 5))\nlet down = crossunder(close, sma(close, 5))\nlet state = 0.0 then if up { 1 } else if down { -1 } else { state.prev }\nshow cum\nshow state',
    );
  });

  it('advances stateful calls inside conditions on every bar', () => {
    compare(
      'let late = close > open\nshow if late { sma(close, 5) } else { 0 }\nshow if late && rising(close, 3) { 1 } else { 0 }\nshow if close > 100 { ema(close, 4) } else if close > 90 { sma(close, 3) } else { rsi(close, 5) }',
    );
  });

  it('keeps one state per call site of a stateful function', () => {
    compare(
      'fn smooth(x, n: int) = ema(x, n)\nshow smooth(close, 5)\nshow smooth(open, 12)\nshow smooth(close, 5) - smooth(open, 12)',
    );
  });

  it('runs loops and mutable locals inside functions', () => {
    compare(
      'fn weighted(x, n: int) {\n  let mut total = 0.0\n  for i = 1 to n {\n    total += x * i\n  }\n  total / n\n}\nshow weighted(close, 4)\nshow weighted(volume, 3) - weighted(high, 6)',
    );
  });

  it('runs while loops with break and continue', () => {
    compare(
      'fn steps(x) {\n  let mut count = 0\n  let mut value = x\n  while true {\n    value = value - 3\n    count += 1\n    if value < 90 { break }\n    if count > 20 { break }\n  }\n  count\n}\nshow steps(close)',
    );
  });

  it('evaluates multi-statement conditionals', () => {
    compare(
      'fn pick(x) {\n  let spread = high - low\n  if x > open {\n    let up = spread * 2\n    up + 1\n  } else if x < open {\n    spread - 1\n  } else {\n    0\n  }\n}\nshow pick(close)',
    );
  });

  it('defaults missing values', () => {
    compare(
      'show change(close, 3) ?? 0\nshow if missing(sma(close, 5)) { 1 } else { 0 }',
    );
  });

  it('covers math functions', () => {
    compare(
      'show abs(close - open)\nshow sqrt(volume)\nshow pow(close, 0.5)\nshow round(close, 2)\nshow round(close)\nshow clamp(close, 99, 101)\nshow max(close, open, 100)\nshow min(close, open)\nshow avg(close, open, high)\nshow floor(close) + ceil(open)\nshow close % 7\nshow toInt(close)\nshow sign(close - open)\nshow log(close) + exp(1) + sin(close) + cos(close)\nshow roundTick(close)',
    );
  });

  it('keeps the history of expressions and of market values', () => {
    compare(
      'show (close + open).prev(3)\nshow volume.prev\nshow barIndex.prev(2)',
    );
  });

  it('exposes bar flags', () => {
    compare(
      'show if isFirst { 1 } else { 0 }\nshow if isLast { 1 } else { 0 }\nshow frame.seconds\nshow closeTime - time',
    );
  });

  it('formats text', () => {
    compare(
      'show len(upper("abc") + fmt(1.5))\nshow len(fmt(close, "0.00"))\nshow parseNumber("12.5") + len(slice("hello", 1, 3))\nshow if contains("hello", "ell") && startsWith("hello", "he") && endsWith("hello", "lo") { 1 } else { 0 }\nshow len(replace("a-b-c", "-", "+") + trim("  x  "))',
    );
  });

  it('survives a second tick that recomputes the last bar', () => {
    compare('show ema(close, 5)\nshow rsi(close, 14)\nshow vwap(typical)');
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

const FULL_TAIL = `int OnInit()
{
    SetIndexBuffer(0, _b0, INDICATOR_DATA);
    PlotIndexSetInteger(0, PLOT_DRAW_TYPE, DRAW_LINE);
    PlotIndexSetString(0, PLOT_LABEL, "Basis");
    PlotIndexSetDouble(0, PLOT_EMPTY_VALUE, EMPTY_VALUE);
    PlotIndexSetInteger(0, PLOT_LINE_COLOR, 0, C'41,98,255');
    PlotIndexSetInteger(0, PLOT_LINE_WIDTH, 2);
    SetIndexBuffer(1, _b1, INDICATOR_DATA);
    PlotIndexSetInteger(1, PLOT_DRAW_TYPE, DRAW_LINE);
    PlotIndexSetString(1, PLOT_LABEL, "Upper");
    PlotIndexSetDouble(1, PLOT_EMPTY_VALUE, EMPTY_VALUE);
    PlotIndexSetInteger(1, PLOT_LINE_COLOR, 0, up);
    SetIndexBuffer(2, _b2, INDICATOR_DATA);
    SetIndexBuffer(3, _b3, INDICATOR_DATA);
    PlotIndexSetInteger(2, PLOT_DRAW_TYPE, DRAW_FILLING);
    PlotIndexSetString(2, PLOT_LABEL, "upper");
    PlotIndexSetDouble(2, PLOT_EMPTY_VALUE, EMPTY_VALUE);
    PlotIndexSetInteger(2, PLOT_LINE_COLOR, 0, C'41,98,255');
    PlotIndexSetInteger(2, PLOT_LINE_COLOR, 1, C'41,98,255');
    SetIndexBuffer(4, _b4, INDICATOR_DATA);
    PlotIndexSetInteger(3, PLOT_DRAW_TYPE, DRAW_LINE);
    PlotIndexSetString(3, PLOT_LABEL, "Hot");
    PlotIndexSetDouble(3, PLOT_EMPTY_VALUE, EMPTY_VALUE);
    PlotIndexSetInteger(3, PLOT_LINE_COLOR, 0, C'120,123,134');
    PlotIndexSetInteger(3, PLOT_LINE_STYLE, STYLE_DOT);
    SetIndexBuffer(5, _b5, INDICATOR_DATA);
    PlotIndexSetInteger(4, PLOT_DRAW_TYPE, DRAW_ARROW);
    PlotIndexSetString(4, PLOT_LABEL, "Mark");
    PlotIndexSetDouble(4, PLOT_EMPTY_VALUE, EMPTY_VALUE);
    PlotIndexSetInteger(4, PLOT_ARROW, 234);
    PlotIndexSetInteger(4, PLOT_ARROW_SHIFT, -12);
    SetIndexBuffer(6, _b6, INDICATOR_DATA);
    PlotIndexSetInteger(5, PLOT_DRAW_TYPE, DRAW_LINE);
    PlotIndexSetString(5, PLOT_LABEL, "Series 8");
    PlotIndexSetDouble(5, PLOT_EMPTY_VALUE, EMPTY_VALUE);
    SetIndexBuffer(7, _b7, INDICATOR_DATA);
    PlotIndexSetInteger(6, PLOT_DRAW_TYPE, DRAW_LINE);
    PlotIndexSetString(6, PLOT_LABEL, "Series 9");
    PlotIndexSetDouble(6, PLOT_EMPTY_VALUE, EMPTY_VALUE);
    IndicatorSetString(INDICATOR_SHORTNAME, "BR");
    IndicatorSetInteger(INDICATOR_DIGITS, _Digits);
    return INIT_SUCCEEDED;
}
`;

const ONCALC_BODY = `        _src1[bar] = nk_source(src, bar, open, high, low, close, tick_volume);
        nk_bollinger(_src1, _s1, _s2, _s3, bar, length, mult);
        mid[bar] = _s1[bar];
        upper[bar] = _s2[bar];
        lower[bar] = _s3[bar];
        _s4[bar] = nk_rsi(close, _s4, _k1, _k2, _k3, _k4, bar, 14);
        strength[bar] = _s4[bar];
        hot[bar] = strength[bar] > 70.0 && close[bar] > upper[bar];
        _s5[bar] = nk_crossover(close, mid, bar);
        rise[bar] = _s5[bar];
        _s6[bar] = nk_crossunder(close, mid, bar);
        drop[bar] = _s6[bar];
        trend[bar] = bar == 0 ? 0.0 : (rise[bar] ? 1.0 : drop[bar] ? -1.0 : nk_at(trend, bar, 1));
        width[bar] = nk_div(upper[bar] - lower[bar], mid[bar]) * 100.0;
        _b0[bar] = nk_out(mid[bar]);
        _b1[bar] = nk_out(upper[bar]);
        _b2[bar] = nk_out(upper[bar]);
        _b3[bar] = nk_out(lower[bar]);
        _b4[bar] = nk_out(70.0);
        _b5[bar] = hot[bar] ? high[bar] : EMPTY_VALUE;
        if(hot[bar] && bar == rates_total - 1 && time[bar] != _alerted1)
        {
            _alerted1 = time[bar];
            Alert("RSI hot above band");
        }
        double _f1_a = close[bar];
        double _f1_b = mid[bar];
        double _r1 = _f1_a > _f1_b ? _f1_a - _f1_b : 0.0;
        _b6[bar] = nk_out(nk_or(_r1, 0.0));
        _b7[bar] = nk_out(nk_at(close, bar, 2) - nk_at(trend, bar, 1));
`;

const exported = (source: string) => exportMql5(analyze(source));
const messages = (source: string, severity: 'error' | 'warning') =>
  exported(source)
    .diagnostics.filter((item) => item.severity === severity)
    .map((item) => `${item.code} ${item.message}`);

const balanced = (code: string): boolean => {
  const stack: string[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  for (const char of code) {
    if ('([{'.includes(char)) stack.push(char);
    if (')]}'.includes(char) && stack.pop() !== pairs[char]) return false;
  }
  return stack.length === 0;
};

describe('the exported file', () => {
  const result = exported(FULL);

  it('exports without errors', () => {
    expect(
      result.diagnostics.filter((item) => item.severity === 'error'),
    ).toEqual([]);
  });

  it('declares the window, buffers and plots', () => {
    expect(result.code.split('\n').slice(0, 4)).toEqual([
      '#property indicator_chart_window',
      '#property indicator_buffers 8',
      '#property indicator_plots 7',
      '#property description "Bands + RSI"',
    ]);
  });

  it('maps params to inputs', () => {
    expect(result.code).toContain(
      'input group "Core"\ninput int length = 20; // length',
    );
    expect(result.code).toContain('input double mult = 2.0; // mult');
    expect(result.code).toContain('input NkSource src = NK_SRC_CLOSE; // src');
    expect(result.code).toContain("input color up = C'38,166,154'; // up");
    expect(result.code).toContain(
      'input string mode = "fast"; // mode (fast | slow)',
    );
  });

  it('configures every plot in OnInit', () => {
    const start = result.code.indexOf('int OnInit()');
    const end = result.code.indexOf('int OnCalculate');
    expect(result.code.slice(start, end).trimEnd()).toBe(FULL_TAIL.trimEnd());
  });

  it('computes every bar in OnCalculate', () => {
    expect(result.code).toContain(ONCALC_BODY);
    expect(result.code.trimEnd().endsWith('    return rates_total;\n}')).toBe(
      true,
    );
  });

  it('resumes from the last computed bar', () => {
    expect(result.code).toContain(
      'const int first = prev_calculated > 0 ? prev_calculated - 1 : 0;',
    );
    expect(result.code).toContain(
      'for(int bar = first; bar < rates_total; bar++)',
    );
  });

  it('only includes the helpers it uses', () => {
    expect(result.code).toContain('double nk_rsi(');
    expect(result.code).toContain('void nk_bollinger(');
    expect(result.code).not.toContain('double nk_hma(');
    expect(result.code).not.toContain('nk_supertrend');
  });

  it('defines every helper that it calls and every array that it uses', () => {
    const code = result.code;
    const called = new Set(code.match(/\bnk_\w+(?=\()/g));
    for (const name of called) {
      expect(code, name).toMatch(
        new RegExp(`^(?:double|bool|string|color|void) ${name}\\(`, 'm'),
      );
    }
    const used = new Set(code.match(/\b_(?:s|a|k|h|b|src)\d+\b/g));
    for (const name of used) {
      expect(code, name).toMatch(
        new RegExp(`^(?:double|bool|string|color) ${name}\\[\\];`, 'm'),
      );
    }
    expect(balanced(code)).toBe(true);
  });

  it('reports what MQL5 cannot draw', () => {
    expect(
      result.diagnostics.map((item) => `${item.severity}:${item.code}`),
    ).toEqual(['warning:W100', 'warning:W100', 'warning:W101', 'warning:W100']);
  });
});

describe('outputs', () => {
  it('matches marks and fills with the runtime', () => {
    const body =
      'let fast = sma(close, 5)\nlet slow = sma(close, 12)\nlet up = crossover(fast, slow)\nmark when up { shape: arrowUp, place: below }\nmark when fast > slow { place: above }\nfill fast to slow\nshow fast';
    const analysis = analyze(HEADER + body);
    const outputs = run(analysis, BARS).outputs;
    const result = simulate(exportMql5(analysis).code, toSim(BARS));
    const marks = outputs.filter((item) => item.kind === 'mark');
    expect(marks).toHaveLength(2);
    marks.forEach((mark, index) => {
      const buffer = result.buffers[index] ?? [];
      const drawn = buffer.flatMap((value, bar) =>
        value === EMPTY ? [] : [bar],
      );
      expect(drawn).toEqual(mark.bars);
    });
    const band = outputs.find((item) => item.kind === 'band');
    const read = (index: number): number[] =>
      (result.buffers[index] ?? []).map((value) =>
        value === EMPTY ? Number.NaN : value,
      );
    expect(
      band?.upper.every((value, bar) =>
        same(value, read(2)[bar] ?? Number.NaN),
      ),
    ).toBe(true);
    expect(
      band?.lower.every((value, bar) =>
        same(value, read(3)[bar] ?? Number.NaN),
      ),
    ).toBe(true);
  });

  it('switches a plot between fixed colors with a color index buffer', () => {
    const analysis = analyze(
      `${HEADER}let delta = close - open\nshow delta { style: columns, color: if delta >= 0 { green } else if delta > -1.0 { orange } else { red } }`,
    );
    const code = exportMql5(analysis);
    expect(code.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(code.code).toContain('DRAW_COLOR_HISTOGRAM');
    expect(code.code).toContain('INDICATOR_COLOR_INDEX');
    expect(code.code).toContain('PLOT_COLOR_INDEXES, 3');
    const result = simulate(code.code, toSim(BARS));
    const values = result.buffers[0] ?? [];
    const indexes = result.buffers[1] ?? [];
    BARS.forEach((bar, at) => {
      const delta = bar.close - bar.open;
      const expected = delta >= 0 ? 0 : delta > -1 ? 1 : 2;
      expect(indexes[at]).toBe(expected);
      expect(values[at]).toBeCloseTo(delta, 9);
    });
  });

  it('maps a two-color fill onto the two colors of a filling plot', () => {
    const code = exported(
      `${HEADER}let fast = sma(close, 5)\nlet slow = sma(close, 12)\nfill fast to slow { color: if fast >= slow { green } else { red } }`,
    );
    expect(code.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(code.code).toContain('DRAW_FILLING');
    expect(code.code).toMatch(/PLOT_LINE_COLOR, 0, .*\n.*PLOT_LINE_COLOR, 1/);
  });

  it('alerts once, on the last bar only', () => {
    const analysis = analyze(
      `${HEADER}alert when isLast as "end"\nalert when close > 0 as "always"\nshow close`,
    );
    const result = simulate(exportMql5(analysis).code, toSim(BARS));
    expect(result.alerts).toEqual(['end', 'always']);
  });

  it('sends the written message of an alert', () => {
    const analysis = analyze(
      `${HEADER}alert when isLast as "end" { message: "Done: " + fmt(close, "0.0") }\nalert when isLast as "plain" { message: "fixed" }\nshow close`,
    );
    const result = simulate(exportMql5(analysis).code, toSim(BARS));
    expect(result.alerts).toHaveLength(2);
    expect(result.alerts[0]).toMatch(/^Done: \d+\.\d$/);
    expect(result.alerts[1]).toBe('fixed');
  });

  it('draws levels as native levels in a separate window', () => {
    const code = exported(
      'indicator "T" { overlay: false }\nparam top = 70.0\nlevel top as "Top" { style: dashed, color: red, width: 1 }\nshow rsi(close, 14)',
    ).code;
    expect(code).toContain('#property indicator_separate_window');
    expect(code).toContain('IndicatorSetInteger(INDICATOR_LEVELS, 1);');
    expect(code).toContain('IndicatorSetDouble(INDICATOR_LEVELVALUE, 0, top);');
    expect(code).toContain(
      'IndicatorSetString(INDICATOR_LEVELTEXT, 0, "Top");',
    );
    expect(code).toContain(
      'IndicatorSetInteger(INDICATOR_LEVELSTYLE, 0, STYLE_DASH);',
    );
    expect(code).toContain(
      "IndicatorSetInteger(INDICATOR_LEVELCOLOR, 0, C'242,54,69');",
    );
    expect(code).toContain('#property indicator_buffers 1');
  });

  it('maps every series style', () => {
    const styles: Record<string, string> = {
      line: 'DRAW_LINE',
      step: 'DRAW_LINE',
      bars: 'DRAW_HISTOGRAM',
      columns: 'DRAW_HISTOGRAM',
      dots: 'DRAW_ARROW',
      cross: 'DRAW_ARROW',
      area: 'DRAW_FILLING',
    };
    for (const [style, draw] of Object.entries(styles)) {
      const code = exported(`${HEADER}show close { style: ${style} }`).code;
      expect(code, style).toContain(`PLOT_DRAW_TYPE, ${draw}`);
    }
  });

  it('shifts plots and sets the precision and the short name', () => {
    const code = exported(
      'indicator "Long title" { short: "LT", precision: 3 }\nshow close { offset: 2 }',
    ).code;
    expect(code).toContain('PlotIndexSetInteger(0, PLOT_SHIFT, 2);');
    expect(code).toContain('IndicatorSetString(INDICATOR_SHORTNAME, "LT");');
    expect(code).toContain('IndicatorSetInteger(INDICATOR_DIGITS, 3);');
  });
});

describe('what cannot be exported', () => {
  it('refuses scripts with errors', () => {
    const result = exported(`${HEADER}show nope`);
    expect(result.code).toBe('');
    expect(result.diagnostics.map((item) => item.code)).toEqual(['E000']);
  });

  it('refuses scripts that are not indicators', () => {
    expect(messages('library "L"\nfn f(x) = x', 'error')[0]).toMatch(/^E001/);
  });

  it('refuses lists', () => {
    expect(
      messages(`${HEADER}let xs = [1, 2, 3]\nshow xs[0]`, 'error').some(
        (item) => item.startsWith('E100'),
      ),
    ).toBe(true);
  });

  it('refuses colors computed bar by bar', () => {
    expect(
      messages(`${HEADER}show close { color: rgb(close, 0, 0) }`, 'error')[0],
    ).toMatch(/^E200/);
  });

  it('refuses a fill that switches colors on an unrelated condition', () => {
    expect(
      messages(
        `${HEADER}fill high to low { color: if close > open { green } else { red } }`,
        'error',
      )[0],
    ).toMatch(/^E200/);
  });

  it('refuses levels at a changing price', () => {
    expect(messages(`${HEADER}level close`, 'error').length).toBeGreaterThan(0);
  });

  it('refuses early returns', () => {
    expect(
      messages(
        `${HEADER}fn f(x) {\n  if x > 1 {\n    return 1\n  }\n  2\n}\nshow f(close)`,
        'error',
      )[0],
    ).toMatch(/^E300/);
  });

  it('refuses memory inside a loop', () => {
    expect(
      messages(
        `${HEADER}fn f(x) {\n  let mut t = 0.0\n  for i = 1 to 3 {\n    t += sma(x, 2)\n  }\n  t\n}\nshow f(close)`,
        'error',
      )[0],
    ).toMatch(/^E300/);
  });
});
