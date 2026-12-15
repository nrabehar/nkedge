import type { Program } from './ast';
import { DiagnosticBag, type Diagnostic } from './diagnostics';
import { lex } from './lexer';
import { parseTokens } from './parser';
import { SourceFile } from './source';

export interface ParseResult {
  source: SourceFile;
  program: Program;
  diagnostics: Diagnostic[];
}

export const parse = (text: string): ParseResult => {
  const diagnostics = new DiagnosticBag();
  const tokens = lex(text, diagnostics);
  const program = parseTokens(tokens, diagnostics);
  return {
    source: new SourceFile(text),
    program,
    diagnostics: diagnostics.toArray(),
  };
};
