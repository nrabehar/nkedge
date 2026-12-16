import type { Program } from './ast';
import { DiagnosticBag, type Diagnostic } from './diagnostics';
import { detectStyle, lex } from './lexer';
import { Parser } from './parser';
import { PythonParser } from './python-parser';
import { SourceFile } from './source';
import type { SourceStyle } from './tokens';

export interface ParseResult {
  source: SourceFile;
  program: Program;
  diagnostics: Diagnostic[];
  style: SourceStyle;
}

export const parseInto = (
  text: string,
  diagnostics: DiagnosticBag,
): { program: Program; style: SourceStyle } => {
  const style = detectStyle(text);
  const tokens = lex(text, diagnostics, style);
  const parser =
    style === 'python'
      ? new PythonParser(tokens, diagnostics)
      : new Parser(tokens, diagnostics);
  return { program: parser.parseProgram(), style };
};

export const parse = (text: string): ParseResult => {
  const diagnostics = new DiagnosticBag();
  const { program, style } = parseInto(text, diagnostics);
  return {
    source: new SourceFile(text),
    program,
    diagnostics: diagnostics.toArray(),
    style,
  };
};
