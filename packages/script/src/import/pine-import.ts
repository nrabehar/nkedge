import { analyze } from '../compile';
import { toPythonStyle } from '../convert';
import type { Diagnostic } from '../syntax/diagnostics';
import { PineTranslator, type PineWarning } from './pine-translate';

export interface PineImportOptions {
  style?: 'classic' | 'python';
}

export interface PineImportResult {
  script: string;
  warnings: PineWarning[];
  diagnostics: readonly Diagnostic[];
  ok: boolean;
}

export const importPine = (
  source: string,
  options: PineImportOptions = {},
): PineImportResult => {
  const translator = new PineTranslator();
  const classic = translator.translate(source);
  const analysis = analyze(classic);
  const diagnostics = analysis.diagnostics;
  const ok =
    translator.warnings.length === 0 &&
    !diagnostics.some((item) => item.severity === 'error');
  let script = classic;
  if (options.style === 'python') {
    try {
      script = toPythonStyle(classic);
    } catch {
      script = classic;
    }
  }
  const mark = script === classic ? '//' : '#';
  const notes = translator.warnings.map(
    (item) => `${mark} Pine line ${item.line}: ${item.message}`,
  );
  if (notes.length > 0) script = `${notes.join('\n')}\n${script}`;
  return { script, warnings: translator.warnings, diagnostics, ok };
};
