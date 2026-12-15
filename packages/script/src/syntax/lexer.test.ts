import { describe, expect, it } from 'vitest';

import { DiagnosticBag } from './diagnostics';
import { lex } from './lexer';
import { tokenize } from './tokenize';

const kinds = (text: string) => {
  const diagnostics = new DiagnosticBag();
  const tokens = lex(text, diagnostics);
  return { tokens, diagnostics };
};

const summary = (text: string): string[] =>
  kinds(text).tokens.map((token) => `${token.kind}:${token.text}`);

describe('lexer', () => {
  it('scans numbers, identifiers and operators', () => {
    expect(summary('let x = 1_000 + 2.5e-1')).toEqual([
      'keyword:let',
      'identifier:x',
      'operator:=',
      'int:1000',
      'operator:+',
      'float:2.5e-1',
      'eof:',
    ]);
  });

  it('scans hexadecimal integers and color literals', () => {
    expect(summary('0xFF #2962FF #f00 #26A69A80')).toEqual([
      'int:0xFF',
      'color:2962FF',
      'color:f00',
      'color:26A69A80',
      'eof:',
    ]);
  });

  it('scans strings with escapes in both quote styles', () => {
    const { tokens, diagnostics } = kinds(`"a\\n\\"b" 'c'`);
    expect(tokens[0]?.text).toBe('a\n"b');
    expect(tokens[1]?.text).toBe('c');
    expect(diagnostics.hasErrors).toBe(false);
  });

  it('reports unterminated strings and unknown characters', () => {
    expect(kinds('"abc').diagnostics.toArray()[0]?.code).toBe('L001');
    expect(kinds('a @ b').diagnostics.toArray()[0]?.code).toBe('L005');
    expect(kinds('#12').diagnostics.toArray()[0]?.code).toBe('L004');
  });

  it('skips line and block comments', () => {
    expect(summary('a // hello\n/* x\ny */ b')).toEqual([
      'identifier:a',
      'newline:\n',
      'identifier:b',
      'eof:',
    ]);
  });

  it('collapses blank lines into one newline token', () => {
    expect(summary('a\n\n\nb')).toEqual([
      'identifier:a',
      'newline:\n',
      'identifier:b',
      'eof:',
    ]);
  });

  it('ignores newlines inside parentheses and brackets', () => {
    expect(summary('f(a,\n b)\n[1,\n2]')).toEqual([
      'identifier:f',
      'operator:(',
      'identifier:a',
      'operator:,',
      'identifier:b',
      'operator:)',
      'newline:\n',
      'operator:[',
      'int:1',
      'operator:,',
      'int:2',
      'operator:]',
      'eof:',
    ]);
  });

  it('keeps newlines significant inside braces nested in parentheses', () => {
    const texts = summary('f(if c {\n a\n b\n})');
    expect(texts.filter((entry) => entry === 'newline:\n')).toHaveLength(3);
  });

  it('continues a line after a trailing binary operator', () => {
    expect(summary('a +\n b')).toEqual([
      'identifier:a',
      'operator:+',
      'identifier:b',
      'eof:',
    ]);
  });

  it('treats semicolons as statement separators', () => {
    expect(summary('a; b')).toEqual([
      'identifier:a',
      'newline:;',
      'identifier:b',
      'eof:',
    ]);
  });

  it('scans pipe and default operators', () => {
    expect(summary('a |> f() ?? none')).toEqual([
      'identifier:a',
      'operator:|>',
      'identifier:f',
      'operator:(',
      'operator:)',
      'operator:??',
      'keyword:none',
      'eof:',
    ]);
  });

  it('continues a line when the next line starts with a pipe', () => {
    const newlines = kinds(
      'let x = close\n  |> sma(14)\n  |> ema(3)\nlet y = 1',
    ).tokens.filter((token) => token.kind === 'newline');
    expect(newlines).toHaveLength(1);
  });

  it('continues a line after then, as and when', () => {
    const newlines = kinds('let x = 0 then\n 1\nshow x as\n "t"').tokens.filter(
      (token) => token.kind === 'newline',
    );
    expect(newlines).toHaveLength(1);
  });
});

describe('tokenize', () => {
  it('returns the tokens and the lexical diagnostics', () => {
    const clean = tokenize('let x = 1');
    expect(clean.tokens.map((token) => token.kind)).toEqual([
      'keyword',
      'identifier',
      'operator',
      'int',
      'eof',
    ]);
    expect(clean.diagnostics).toEqual([]);
    expect(tokenize('let x = "open').diagnostics.length).toBeGreaterThan(0);
  });
});
