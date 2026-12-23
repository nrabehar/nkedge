import { describe, expect, it } from 'vitest';

import { constrainAnchors } from '../semantic/anchor-locks';
import { analyze } from '../compile';
import { run } from '../runtime/run';
import { parse } from '../syntax/parse';
import type { DrawOutput } from '../runtime/outputs';
import { diagnose, execute, failing } from './helpers';

const HEADER = 'indicator "T"\n';
const CLOSES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const draws = (source: string, closes: readonly number[] = CLOSES) =>
  execute(source, closes).outputs.filter(
    (output): output is DrawOutput => output.kind === 'draw',
  );

describe('draw statements', () => {
  it('parses every shape', () => {
    const source = [
      HEADER,
      'draw line (time, close) to (time, open)',
      'draw box (time, high) to (closeTime, low) when close > open',
      'draw note (time, high) as "Hello"',
      'draw ellipse (time, high) to (closeTime, low)',
    ].join('\n');
    const { program, diagnostics } = parse(source);
    expect(diagnostics.filter((item) => item.severity === 'error')).toEqual([]);
    const shapes = program.body.flatMap((statement) =>
      statement.kind === 'output' ? [statement.shape] : [],
    );
    expect(shapes).toEqual(['line', 'box', 'note', 'ellipse']);
  });

  it('draws arrows and ellipses', () => {
    const [arrow, ellipse] = draws(
      [
        HEADER,
        'draw line (time, close) to (time, open) { arrow: both }',
        'draw ellipse (time, high) to (closeTime, low) { width: 3 }',
      ].join('\n'),
    );
    expect(arrow?.arrow).toBe('both');
    expect(ellipse?.shape).toBe('ellipse');
    expect(ellipse?.width).toBe(3);
    expect(ellipse?.fill).toBe(0x2962ff26);
  });

  it('rejects an unknown arrow', () => {
    const { diagnostics } = analyze(
      `${HEADER}draw line (time, close) to (time, open) { arrow: sideways }`,
    );
    expect(diagnostics.some((item) => item.severity === 'error')).toBe(true);
  });

  it('draws once on the last bar by default', () => {
    const [line] = draws(`${HEADER}draw line (time, close) to (time, open)`);
    expect(line?.items).toHaveLength(1);
    expect(line?.items[0]?.bar).toBe(CLOSES.length - 1);
    expect(line?.items[0]?.y1).toBe(10);
  });

  it('draws on every bar where the condition holds', () => {
    const [box] = draws(
      `${HEADER}draw box (time, high) to (closeTime, low) when close > 7`,
    );
    expect(box?.items.map((item) => item.bar)).toEqual([7, 8, 9]);
  });

  it('applies static properties', () => {
    const [line] = draws(
      `${HEADER}draw line (time, close) to (time, open) { width: 4, style: dashed, extend: right, color: #ff0000 }`,
    );
    expect(line?.width).toBe(4);
    expect(line?.style).toBe('dashed');
    expect(line?.extend).toBe('right');
    expect(line?.color).toBe(0xff0000ff);
  });

  it('evaluates per-bar colors and text', () => {
    const [note] = draws(
      `${HEADER}draw note (time, high) when close > 8 { text: fmt(close, "0.0"), color: if close > 9 { #00ff00 } else { #ff0000 } }`,
    );
    expect(note?.items.map((item) => item.text)).toEqual(['9.0', '10.0']);
    expect(note?.items.map((item) => item.color)).toEqual([
      0xff0000ff, 0x00ff00ff,
    ]);
  });

  it('uses the title as the text of a note', () => {
    const [note] = draws(`${HEADER}draw note (time, high) as "Hello"`);
    expect(note?.items[0]?.text).toBe('Hello');
  });

  it('keeps only the most recent drawings', () => {
    const closes = Array.from({ length: 700 }, (_, index) => index + 1);
    const [line] = draws(
      `${HEADER}draw line (time, close) to (time, open) when true`,
      closes,
    );
    expect(line?.items).toHaveLength(500);
    expect(line?.items[499]?.bar).toBe(699);
  });

  it('skips drawings whose coordinates are missing', () => {
    const [line] = draws(
      `${HEADER}draw line (time, sma(close, 5)) to (time, close) when true`,
    );
    expect(line?.items[0]?.bar).toBe(4);
  });

  it('rejects points that are not a pair of numbers', () => {
    expect(diagnose(`${HEADER}draw line close to (time, open)`)).toContain(
      'error:S052',
    );
    expect(
      diagnose(`${HEADER}draw line (time, close, open) to (time, open)`),
    ).toContain('error:S052');
  });

  it('rejects unknown shapes and properties', () => {
    expect(failing(`${HEADER}draw circle (time, close)`)).toBe(true);
    expect(
      diagnose(
        `${HEADER}draw line (time, close) to (time, open) { fill: #fff }`,
      ),
    ).toContain('error:S046');
  });
});

describe('anchors', () => {
  const TOOL = 'tool "Segment"\nanchor a\nanchor b\ndraw line a to b';

  it('are only allowed in tool scripts', () => {
    expect(diagnose(`${HEADER}anchor a`)).toContain('error:S051');
    expect(failing(TOOL)).toBe(false);
  });

  it('are listed by the analysis', () => {
    expect(analyze(TOOL).anchors).toEqual(['a', 'b']);
  });

  it('feed the drawing with the placed points', () => {
    const result = execute(TOOL, CLOSES, {
      anchors: { a: [1000, 5], b: [2000, 7] },
    });
    const line = result.outputs.find(
      (output): output is DrawOutput => output.kind === 'draw',
    );
    expect(line?.items[0]).toMatchObject({ x1: 1000, y1: 5, x2: 2000, y2: 7 });
  });

  it('draw nothing until they are placed', () => {
    const result = execute(TOOL, CLOSES);
    const line = result.outputs.find(
      (output): output is DrawOutput => output.kind === 'draw',
    );
    expect(line?.items).toEqual([]);
  });

  it('can be destructured', () => {
    const source =
      'tool "T"\nanchor a\nlet (t, p) = a\ndraw note (t, p) as "x"';
    const result = execute(source, CLOSES, { anchors: { a: [10, 20] } });
    const note = result.outputs.find(
      (output): output is DrawOutput => output.kind === 'draw',
    );
    expect(note?.items[0]).toMatchObject({ x1: 10, y1: 20 });
  });

  it('can be tied to another anchor on one axis', () => {
    const source =
      'tool "T"\nanchor base\nanchor stop { axis: "price", along: "base" }\nanchor span { axis: "time", along: "base" }\nlet (t, p) = stop\nlet (e, q) = span\ndraw line (t, p) to (e, q)';
    expect(analyze(source).locks).toEqual({
      stop: { axis: 'price', along: 'base' },
      span: { axis: 'time', along: 'base' },
    });
    const result = execute(source, CLOSES, {
      anchors: { base: [100, 10], stop: [999, 12], span: [300, 999] },
    });
    const line = result.outputs.find(
      (output): output is DrawOutput => output.kind === 'draw',
    );
    expect(line?.items[0]).toMatchObject({ x1: 100, y1: 12, x2: 300, y2: 10 });
  });

  it('rebuilds a missing tied anchor from the others', () => {
    const rebuilt = constrainAnchors(
      { base: [100, 10], stop: [300, 12] },
      {
        stop: { axis: 'price', along: 'base' },
        span: { axis: 'time', along: 'base' },
      },
    );
    expect(rebuilt['stop']).toEqual([100, 12]);
    expect(rebuilt['span']).toEqual([300, 10]);
  });

  it('rejects a tie to an unknown anchor or axis', () => {
    expect(
      diagnose('tool "T"\nanchor a { axis: "price", along: "zz" }'),
    ).toContain('error:S054');
    expect(
      diagnose('tool "T"\nanchor a\nanchor b { axis: "depth", along: "a" }'),
    ).toContain('error:S047');
  });
});

describe('parameter-driven styles', () => {
  const SOURCE = [
    'tool "T"',
    'param look = "dashed" { options: ["solid", "dashed", "dotted"] }',
    'param reach = "right" { options: ["none", "left", "right", "both"] }',
    'param thick: int = 4 { min: 1, max: 8 }',
    'param tint: color = #00FF00',
    'anchor a',
    'anchor b',
    'draw line a to b { style: look, extend: reach, width: thick, color: tint }',
  ].join('\n');

  const line = (params: Record<string, string | number | boolean>) =>
    execute(SOURCE, CLOSES, {
      anchors: { a: [1000, 5], b: [2000, 7] },
      params,
    }).outputs.find((output): output is DrawOutput => output.kind === 'draw');

  it('reads the style, extension and width from params', () => {
    expect(line({})).toMatchObject({
      style: 'dashed',
      extend: 'right',
      width: 4,
    });
    expect(line({})?.items[0]?.color).toBe(0x00ff00ff);
  });

  it('follows the values the user picks', () => {
    expect(line({ look: 'dotted', reach: 'both', thick: 2 })).toMatchObject({
      style: 'dotted',
      extend: 'both',
      width: 2,
    });
  });

  it('only accepts a text for a choice', () => {
    expect(
      failing(
        `${HEADER}param n = 1\ndraw line (time, close) to (time, open) { style: n }`,
      ),
    ).toBe(true);
    expect(
      failing(
        `${HEADER}draw line (time, close) to (time, open) { style: if close > open { solid } else { dashed } }`,
      ),
    ).toBe(true);
  });

  it('keeps indicator outputs constant', () => {
    expect(
      failing(`${HEADER}param look = "dashed"\nlevel 1 { style: look }`),
    ).toBe(true);
  });
});

describe('fmtPrice', () => {
  it('uses the decimals of the symbol', () => {
    const source = `${HEADER}show len(fmtPrice(1.23456789))`;
    const digits = (mintick: number) =>
      execute(source, [1, 2], { symbol: { mintick } }).outputs[0];
    expect(digits(0.01)).toMatchObject({ values: [4, 4] });
    expect(digits(0.00001)).toMatchObject({ values: [7, 7] });
    expect(digits(1)).toMatchObject({ values: [1, 1] });
  });
});

const source = (body: string) => `${HEADER}${body}`;

describe('persistent drawings', () => {
  it('updates the drawing that shares a key instead of adding another', () => {
    const [box] = draws(
      source(
        'draw box (time, high) to (closeTime, low) when true { key: "session" }',
      ),
    );
    expect(box?.items).toHaveLength(1);
    expect(box?.items[0]?.bar).toBe(0);
    expect(box?.items[0]?.y1).toBe(11);
  });

  it('keeps one drawing per key value', () => {
    const [line] = draws(
      source(
        'draw line (time, close) to (closeTime, close) when true { key: "k" + floor(barIndex / 5) }',
      ),
    );
    expect(line?.items).toHaveLength(2);
    expect(line?.items.map((item) => item.bar)).toEqual([0, 5]);
    expect(line?.items.map((item) => item.y2)).toEqual([5, 10]);
  });

  it('removes a keyed drawing when its remove flag is true', () => {
    const [line] = draws(
      source(
        'draw line (time, close) to (closeTime, close) when barIndex < 3 { key: "k", remove: barIndex == 5 }',
      ),
    );
    expect(line?.items).toHaveLength(0);
    const [gone] = draws(
      source(
        'draw line (time, close) to (closeTime, close) { key: "k", remove: barIndex == 5 }',
      ),
    );
    expect(gone?.items).toHaveLength(1);
  });

  it('keeps unkeyed drawings appending', () => {
    const [line] = draws(
      source('draw line (time, close) to (closeTime, close) when true'),
    );
    expect(line?.items).toHaveLength(CLOSES.length);
  });
});

describe('session boxes', () => {
  it('grows one box per session', () => {
    const hours = Array.from({ length: 72 }, (_, index) => 100 + (index % 9));
    const candles = hours.map((close, index) => ({
      time: Date.UTC(2026, 0, 5) + index * 3_600_000,
      open: close,
      high: close + 1,
      low: close - 1,
      close,
      volume: 1,
    }));
    const analysis = analyze(
      [
        HEADER,
        'let inside = inSession("0900-1200")',
        'let started = inside && !inside.prev',
        'let top = high then if started { high } else { max(top.prev, high) }',
        'let opening = time then if started { time } else { opening.prev }',
        'draw box (opening, top) to (closeTime, low) when inside { key: "r" + opening }',
      ].join('\n'),
    );
    const result = run(analysis, candles, {
      symbol: { timeframeSeconds: 3600 },
    });
    expect(result.error).toBeUndefined();
    const [box] = result.outputs.filter(
      (output): output is DrawOutput => output.kind === 'draw',
    );
    expect(box?.items).toHaveLength(3);
    expect(box?.items[0]?.x2).toBe(Date.UTC(2026, 0, 5, 12));
  });
});

describe('paths from a list of points', () => {
  it('replaces the whole path with the points given on one bar', () => {
    const [path] = draws(
      `${HEADER}draw path [(time, close), (time + 10, close * 2), (time + 20, close)] when isLast { closed: true }`,
    );
    expect(path?.items.map((item) => item.y1)).toEqual([10, 20, 10]);
    expect(path?.closed).toBe(true);
  });

  it('keeps only the points of the latest bar that drew', () => {
    const [path] = draws(
      `${HEADER}draw path [(time, close), (time + 10, close)] when close > 8`,
    );
    expect(path?.items.map((item) => item.y1)).toEqual([10, 10]);
  });

  it('rejects a list of values that are not points', () => {
    expect(diagnose(`${HEADER}draw path [close, open]`)).toContain(
      'error:S052',
    );
  });
});
