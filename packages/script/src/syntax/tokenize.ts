import { DiagnosticBag, type Diagnostic } from './diagnostics';
import { lex } from './lexer';
import type { Token } from './tokens';

export interface TokenizeResult {
  tokens: Token[];
  diagnostics: Diagnostic[];
}

export const tokenize = (text: string): TokenizeResult => {
  const bag = new DiagnosticBag();
  const tokens = lex(text, bag);
  return { tokens, diagnostics: bag.toArray() };
};
