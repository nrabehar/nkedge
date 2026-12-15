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
  'var',
  'fn',
  'type',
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
  'na',
  'export',
  'import',
  'as',
]);
