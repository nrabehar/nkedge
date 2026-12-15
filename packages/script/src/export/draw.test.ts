import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { exportMql5 } from './mql5';
import { exportPine } from './pine';

const TOOL = [
  'tool "Zone"',
  'anchor a',
  'anchor b',
  'draw line a to b { color: red, width: 3, style: dashed, extend: right }',
  'draw box a to b { fill: #2962FF40 }',
  'let (t, p) = a',
  'draw note (t, p) as "Entry" { place: above, size: large }',
].join('\n');

const INDICATOR = [
  'indicator "Marks" { overlay: true }',
  'draw line (time, high) to (closeTime, low) when close > open',
  'draw note (time, high) when close > open { text: fmt(close, "0.00"), color: if close > open { green } else { red } }',
].join('\n');

describe('Pine export of drawings', () => {
  it('turns anchors into confirmed inputs and drawings into objects', () => {
    const result = exportPine(analyze(TOOL));
    expect(result.diagnostics).toEqual([]);
    const code = result.code;
    expect(code).toContain('indicator("Zone", overlay=true');
    expect(code).toContain('max_lines_count=500');
    expect(code).toContain('max_boxes_count=500');
    expect(code).toContain('max_labels_count=500');
    expect(code).toContain(
      'a_time = input.time(timestamp(2026, 1, 1, 0, 0), "a", confirm=true)',
    );
    expect(code).toContain('b_price = input.price(0.0, "b", confirm=true)');
    expect(code).toContain(
      'line.new(a_time, a_price, b_time, b_price, xloc=xloc.bar_time, extend=extend.right, color=color.red, style=line.style_dashed, width=3)',
    );
    expect(code).toContain(
      'box.new(math.min(a_time, b_time), math.max(a_price, b_price), math.max(a_time, b_time), math.min(a_price, b_price)',
    );
    expect(code).toContain('t = a_time');
    expect(code).toContain('p = a_price');
    expect(code).toContain(
      'label.new(t, p, "Entry", xloc=xloc.bar_time, style=label.style_label_down',
    );
  });

  it('draws on the last bar when there is no condition', () => {
    const code = exportPine(analyze(TOOL)).code;
    expect(code).toMatch(/if barstate\.islast\n\s+line\.new/);
  });

  it('draws on matching bars and keeps dynamic text and colors', () => {
    const code = exportPine(analyze(INDICATOR)).code;
    expect(code).toMatch(
      /if close > open\n\s+line\.new\(time, high, time_close, low/,
    );
    expect(code).toContain('str.tostring(close, "0.00")');
    expect(code).toContain('textcolor=');
  });
});

describe('MQL5 export of drawings', () => {
  it('turns anchors into inputs and drawings into chart objects', () => {
    const result = exportMql5(analyze(TOOL));
    const code = result.code;
    expect(code).toContain("input datetime a_time = D'2026.01.01 00:00';");
    expect(code).toContain('input double b_price = 0.0;');
    expect(code).toContain('void nk_line(');
    expect(code).toContain('void nk_box(');
    expect(code).toContain('void nk_note(');
    expect(code).toContain(
      'nk_line(MQLInfoString(MQL_PROGRAM_NAME) + "_d0", ((double)a_time * 1000.0), a_price, ((double)b_time * 1000.0), b_price, C\'242,54,69\', 3, STYLE_DASH, false, true);',
    );
    expect(code).toContain('if(bar == rates_total - 1)');
    expect(code).toContain('ANCHOR_LOWER');
    expect(code).toContain('void OnDeinit(const int reason)');
    expect(
      result.diagnostics.filter((item) => item.severity === 'error'),
    ).toEqual([]);
  });

  it('names per-bar drawings so that they are capped', () => {
    const code = exportMql5(analyze(INDICATOR)).code;
    expect(code).toContain('IntegerToString(bar % 500)');
    expect(code).toContain('if(close[bar] > open[bar])');
  });

  it('warns about what MQL5 cannot draw', () => {
    const warnings = exportMql5(analyze(TOOL)).diagnostics.map(
      (item) => item.message,
    );
    expect(warnings.some((message) => message.includes('one color'))).toBe(
      true,
    );
  });
});
