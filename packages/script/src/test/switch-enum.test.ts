import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { execute, seriesOf, values } from './helpers';

const closes = [1, 2, 3, 4, 5];
const shown = (source: string) =>
  values(seriesOf(execute(`indicator "T"\n${source}`, closes).outputs, 0));

describe('switch', () => {
  it('picks the case that equals the subject', () => {
    expect(
      shown(
        'let k = close % 3\nshow switch k {\n 1 -> 10\n 2 -> 20\n else -> 0\n}',
      ),
    ).toEqual([10, 20, 0, 10, 20]);
  });

  it('groups several values in one case', () => {
    expect(
      shown('show switch close { 1, 2 -> 1\n 5 -> 5\n else -> 9 }'),
    ).toEqual([1, 1, 9, 9, 5]);
  });

  it('works without a subject as a chain of conditions', () => {
    expect(
      shown('show switch { close < 2 -> 1\n close < 4 -> 2\n else -> 3 }'),
    ).toEqual([1, 2, 2, 3, 3]);
  });

  it('evaluates a computed subject once', () => {
    expect(
      shown('show switch close + 1 { 2 -> 100\n 3 -> 200\n else -> 0 }'),
    ).toEqual([100, 200, 0, 0, 0]);
  });

  it('accepts a block as the body of a case', () => {
    expect(
      shown('show switch close { 1 -> { let a = 4\n a * 2 }\n else -> 0 }'),
    ).toEqual([8, 0, 0, 0, 0]);
  });
});

describe('enum', () => {
  const MODE = 'enum Mode { fast, slow }\n';

  it('compares and switches on members', () => {
    expect(
      shown(
        `${MODE}let m = if close > 2 { Mode.fast } else { Mode.slow }\nshow switch m { Mode.fast -> 1\n Mode.slow -> 2 }`,
      ),
    ).toEqual([2, 2, 1, 1, 1]);
    expect(
      shown(`${MODE}show if Mode.fast == Mode.fast { 1 } else { 0 }`),
    ).toEqual([1, 1, 1, 1, 1]);
  });

  it('rejects an unknown member and mixing enums with text', () => {
    const unknown = analyze(`indicator "T"\n${MODE}let a = Mode.fats`);
    expect(unknown.diagnostics.some((item) => item.code === 'S024')).toBe(true);
    const mixed = analyze(`indicator "T"\n${MODE}let a: Mode = "fast"`);
    expect(mixed.diagnostics.some((item) => item.severity === 'error')).toBe(
      true,
    );
  });
});

describe('for in', () => {
  it('walks a list and a list with its index', () => {
    expect(
      shown(
        'fn sum() { let mut total = 0\n for v in [1, 2, 3] { total += v }\n for i, v in [10, 20] { total += i * v }\n total }\nshow sum()',
      ),
    ).toEqual([26, 26, 26, 26, 26]);
  });
});

describe('enum param', () => {
  const SOURCE = `indicator "T"
enum Mode { fast, slow }
param mode: Mode = Mode.slow
show switch mode { Mode.fast -> 1
 Mode.slow -> 2 }`;

  it('becomes a choice with the members as options', () => {
    const analysis = analyze(SOURCE);
    expect(analysis.diagnostics).toEqual([]);
    expect(analysis.params[0]).toMatchObject({
      kind: 'choice',
      options: ['fast', 'slow'],
      defaultValue: 'slow',
    });
  });

  it('follows the chosen value', () => {
    expect(
      values(
        seriesOf(
          execute(SOURCE, closes, { params: { mode: 'fast' } }).outputs,
          0,
        ),
      ),
    ).toEqual([1, 1, 1, 1, 1]);
    expect(values(seriesOf(execute(SOURCE, closes).outputs, 0))).toEqual([
      2, 2, 2, 2, 2,
    ]);
  });

  it('rejects a default that is not a member', () => {
    const wrong = analyze(
      'indicator "T"\nenum Mode { fast }\nparam mode: Mode = "fast"',
    );
    expect(wrong.diagnostics.some((item) => item.code === 'S041')).toBe(true);
  });
});

describe('python style', () => {
  it('writes and reads an enum back', async () => {
    const { toPythonStyle } = await import('../convert');
    const classic = 'indicator "T"\nenum Mode { fast, slow }\nshow 1';
    const python = toPythonStyle(classic);
    const analysis = analyze(python);
    expect(analysis.diagnostics).toEqual([]);
    expect(python).toContain('enum Mode:');
  });

  it('reads a switch', () => {
    const analysis = analyze(
      'indicator("T")\nx = switch close:\n    1 -> 5\n    else -> 0\nshow(x)',
    );
    expect(analysis.diagnostics.filter((d) => d.severity === 'error')).toEqual(
      [],
    );
  });
});
