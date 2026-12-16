import { DiagnosticBag } from './syntax/diagnostics';
import { parseInto } from './syntax/parse';
import { toPython } from './syntax/python-printer';

export const toPythonStyle = (text: string): string => {
  const diagnostics = new DiagnosticBag();
  const { program, style } = parseInto(text, diagnostics);
  if (style === 'python') return text;
  const failure = diagnostics
    .toArray()
    .find((diagnostic) => diagnostic.severity === 'error');
  if (failure) throw new Error(failure.message);
  return toPython(program);
};
