import { describe, expect, it } from 'vitest';

import { analyze } from '../compile';
import { describeAt } from '../service/describe';
import { libraryMembers } from '../service/interface';
import { signatureAt } from '../service/signature';
import { suggestNames, unknownName } from '../service/suggest';
import { definitionAt, referencesAt, renameAt } from '../service/symbols';

const SOURCE = `indicator "T"
param length: int = 14
let fast = sma(close, length)
fn twice(x: number) -> number { x * 2 }
show twice(fast)
show fast + 1`;

const at = (needle: string, nth = 0): number => {
  let from = -1;
  for (let count = 0; count <= nth; count += 1)
    from = SOURCE.indexOf(needle, from + 1);
  return from;
};

describe('describe', () => {
  const analysis = analyze(SOURCE);

  it('explains a builtin function with its signature and summary', () => {
    const found = describeAt(analysis, at('sma') + 1);
    expect(found?.title).toMatch(/^sma\(/);
    expect(found?.summary).not.toBe('');
  });

  it('gives the type and the qualifier of a variable', () => {
    const found = describeAt(analysis, at('fast', 1) + 1);
    expect(found?.title).toBe('let fast: number');
    expect(found?.detail).toBe('bar');
    expect(describeAt(analysis, at('length', 1) + 1)?.detail).toBe('param');
  });

  it('shows a user function with typed parameters', () => {
    expect(describeAt(analysis, at('twice', 1) + 1)?.title).toBe(
      'fn twice(x: number) -> number',
    );
  });
});

describe('signature help', () => {
  it('follows the argument being typed, also by name', () => {
    const help = signatureAt('indicator "T"\nshow sma(close, ', 30);
    expect(help?.label).toMatch(/^sma\(/);
    expect(help?.active).toBe(1);
    expect(
      signatureAt('indicator "T"\nshow sma(close, length=', 40)?.active,
    ).toBe(1);
    expect(signatureAt('indicator "T"\nshow close', 20)).toBeUndefined();
    expect(
      signatureAt('indicator "T"\nshow sma(abs(close), ', 36)?.active,
    ).toBe(1);
  });

  it('knows the functions of the script', () => {
    const analysis = analyze(SOURCE);
    const text = `${SOURCE}\nshow twice(`;
    expect(signatureAt(text, text.length, analysis)?.label).toBe(
      'twice(x: number) -> number',
    );
  });
});

describe('symbols', () => {
  const analysis = analyze(SOURCE);

  it('finds the declaration and every use', () => {
    const definition = definitionAt(analysis, SOURCE, at('fast', 2));
    expect(definition && SOURCE.slice(definition.start, definition.end)).toBe(
      'fast',
    );
    expect(definition?.start).toBe(at('fast', 0));
    expect(
      referencesAt(analysis, SOURCE, at('fast', 0)).map((item) => item.start),
    ).toEqual([at('fast', 0), at('fast', 1), at('fast', 2)]);
  });

  it('renames across the script and refuses clashes and keywords', () => {
    const result = renameAt(analysis, SOURCE, at('fast', 0), 'quick');
    expect(result.edits).toHaveLength(3);
    expect(
      renameAt(analysis, SOURCE, at('fast', 0), 'length').error,
    ).toBeDefined();
    expect(
      renameAt(analysis, SOURCE, at('fast', 0), 'for').error,
    ).toBeDefined();
    expect(renameAt(analysis, SOURCE, at('fast', 0), '1x').error).toBeDefined();
  });

  it('renames a function and its parameter', () => {
    expect(
      renameAt(analysis, SOURCE, at('twice', 0), 'dbl').edits,
    ).toHaveLength(2);
    expect(
      renameAt(analysis, SOURCE, at('x: number'), 'v').edits.length,
    ).toBeGreaterThanOrEqual(2);
  });
});

describe('did you mean', () => {
  it('suggests a close name for an unknown one', () => {
    const analysis = analyze('indicator "T"\nlet fast = 1\nshow fsat + clsoe');
    const unknown = analysis.diagnostics
      .map((item) => unknownName(item.message))
      .filter((item): item is string => item !== undefined);
    expect(unknown).toEqual(['fsat', 'clsoe']);
    expect(suggestNames(analysis, 'fsat')).toEqual(['fast']);
    expect(suggestNames(analysis, 'clsoe')).toContain('close');
  });
});

describe('library members', () => {
  it('lists only what the library exports, with signatures', () => {
    const members = libraryMembers(
      'library "L"\nexport fn f(x: number) -> number { x }\nfn hidden() { 1 }\nexport type P { a: number }\nexport enum M { a, b }\nexport let k = 1',
    );
    expect(members.map((item) => item.signature)).toEqual([
      'f(x: number) -> number',
      'type P { a: number }',
      'enum M { a, b }',
      'let k',
    ]);
  });
});

describe('members', () => {
  it('knows what follows a dot from the type before it', async () => {
    const { membersBefore } = await import('../service/members');
    const text =
      'indicator "T"\ntype P { x: number  y: number }\nfn P.grow(self) -> number { self.x }\nenum M { a, b }\nlet p = P(1, 2)\nshow p.x + M.a';
    const analysis = analyze(text);
    const names = (needle: string) =>
      membersBefore(analysis, text.indexOf(needle) + 1)?.map(
        (item) => item.name,
      );
    expect(names('p.x')).toEqual(['x', 'y', 'grow']);
    expect(names('M.a')).toEqual(['a', 'b']);
  });
});
