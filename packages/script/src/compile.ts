import { checkProgram } from './semantic/checker';
import type { Analysis } from './semantic/symbols';
import { DiagnosticBag } from './syntax/diagnostics';
import { linkLibraries, type LibraryResolver } from './syntax/link';
import { parseInto } from './syntax/parse';
import { SourceFile } from './syntax/source';

export const analyze = (
  text: string,
  libraries?: LibraryResolver,
): Analysis => {
  const diagnostics = new DiagnosticBag();
  const { program } = parseInto(text, diagnostics);
  if (libraries) linkLibraries(program, diagnostics, libraries);
  return checkProgram(new SourceFile(text), program, diagnostics);
};

export const hasErrors = (analysis: Analysis): boolean =>
  analysis.diagnostics.some((diagnostic) => diagnostic.severity === 'error');
