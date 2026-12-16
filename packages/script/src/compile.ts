import { checkProgram } from './semantic/checker';
import type { Analysis } from './semantic/symbols';
import { DiagnosticBag } from './syntax/diagnostics';
import { parseInto } from './syntax/parse';
import { SourceFile } from './syntax/source';

export const analyze = (text: string): Analysis => {
  const diagnostics = new DiagnosticBag();
  const { program } = parseInto(text, diagnostics);
  return checkProgram(new SourceFile(text), program, diagnostics);
};

export const hasErrors = (analysis: Analysis): boolean =>
  analysis.diagnostics.some((diagnostic) => diagnostic.severity === 'error');
