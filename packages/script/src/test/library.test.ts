import { describe, expect, it } from 'vitest';

import { analyze, hasErrors } from '../compile';
import { run } from '../runtime/run';
import type { Candle } from '../runtime/value';
import { seriesOf, values } from './helpers';

const START = Date.UTC(2026, 0, 1);
const candles: Candle[] = [1, 2, 3, 4].map((close, index) => ({
  time: START + index * 60_000,
  open: close,
  high: close,
  low: close,
  close,
  volume: 1,
}));

const MATHS = `library "Maths"
export fn double(x: number) -> number { x * 2 }
fn hidden(x: number) -> number { x + 100 }
export fn shifted(x: number) -> number { hidden(x) }
export type Point { x: number  y: number = 7 }
export enum Mode { fast, slow }
export let base = 10`;

const libraries: Record<string, string> = {
  Maths: MATHS,
  Wrapper: `library "Wrapper"\nimport "Maths" as m\nexport fn quad(x: number) -> number { m.double(m.double(x)) }`,
  Loop: `library "Loop"\nimport "Loop" as self\nexport fn f(x: number) -> number { x }`,
  Plain: 'indicator "Plain"\nshow close',
};
const resolve = (name: string) => libraries[name];

const show = (source: string) => {
  const analysis = analyze(source, resolve);
  if (hasErrors(analysis)) {
    throw new Error(
      analysis.diagnostics
        .map((item) => `${item.code}: ${item.message}`)
        .join('\n'),
    );
  }
  return values(seriesOf(run(analysis, candles).outputs, 0));
};

const codes = (source: string) =>
  analyze(source, resolve).diagnostics.map((item) => item.code);

describe('libraries', () => {
  it('calls exported functions through the alias', () => {
    expect(
      show('indicator "T"\nimport "Maths" as m\nshow m.double(close)'),
    ).toEqual([2, 4, 6, 8]);
  });

  it('keeps private helpers working inside the library', () => {
    expect(
      show('indicator "T"\nimport "Maths" as m\nshow m.shifted(close)'),
    ).toEqual([101, 102, 103, 104]);
  });

  it('shares types, enums and constants', () => {
    expect(
      show(
        'indicator "T"\nimport "Maths" as m\nlet p = m.Point(close, 1)\nlet mode = m.Mode.slow\nshow p.x + p.y + m.base + (if mode == m.Mode.slow { 1 } else { 0 })',
      ),
    ).toEqual([13, 14, 15, 16]);
  });

  it('follows imports of imports', () => {
    expect(
      show('indicator "T"\nimport "Wrapper" as w\nshow w.quad(close)'),
    ).toEqual([4, 8, 12, 16]);
  });

  it('keeps two aliases of the same library apart', () => {
    expect(
      show(
        'indicator "T"\nimport "Maths" as a\nimport "Maths" as b\nshow a.double(close) + b.base',
      ),
    ).toEqual([12, 14, 16, 18]);
  });

  it('reports what cannot be imported', () => {
    expect(codes('indicator "T"\nimport "Nope" as n\nshow 1')).toContain(
      'L001',
    );
    expect(codes('indicator "T"\nimport "Plain" as n\nshow 1')).toContain(
      'L004',
    );
    expect(codes('indicator "T"\nimport "Loop" as n\nshow 1')).toContain(
      'L003',
    );
    expect(
      codes('indicator "T"\nimport "Maths" as m\nshow m.hidden(1)'),
    ).toContain('L005');
    expect(
      codes('indicator "T"\nimport "Maths" as m\nimport "Maths" as m\nshow 1'),
    ).toContain('L006');
  });

  it('cannot be resolved without a resolver', () => {
    expect(
      analyze('indicator "T"\nimport "Maths" as m\nshow 1').diagnostics.map(
        (d) => d.code,
      ),
    ).toContain('S017');
  });
});
