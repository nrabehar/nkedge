import type { Span } from './source';

export type TokenKind =
  | 'int'
  | 'float'
  | 'string'
  | 'color'
  | 'identifier'
  | 'keyword'
  | 'operator'
  | 'newline'
  | 'eof';

export interface Token {
  kind: TokenKind;
  text: string;
  span: Span;
}

export const KEYWORDS: ReadonlySet<string> = new Set([
  'let',
  'mut',
  'varip',
  'fn',
  'type',
  'enum',
  'switch',
  'if',
  'else',
  'for',
  'in',
  'to',
  'by',
  'while',
  'break',
  'continue',
  'return',
  'true',
  'false',
  'none',
  'export',
  'import',
  'as',
  'param',
  'input',
  'show',
  'level',
  'fill',
  'shade',
  'candle',
  'paintbar',
  'mark',
  'alert',
  'trace',
  'draw',
  'anchor',
  'enter',
  'exit',
  'cancel',
  'on',
  'when',
  'then',
]);

export const PYTHON_KEYWORDS: ReadonlySet<string> = new Set([
  'def',
  'class',
  'elif',
  'and',
  'or',
  'not',
  'True',
  'False',
  'None',
]);

export type SourceStyle = 'classic' | 'python';

export const CONTINUING_KEYWORDS: ReadonlySet<string> = new Set([
  'to',
  'by',
  'in',
  'as',
  'when',
  'then',
  'else',
]);
