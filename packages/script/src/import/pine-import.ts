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

const NUMBER_CONDITION = 'The condition must be bool, but this is number';

const repairConditions = (script: string): string => {
  let current = script;
  for (let round = 0; round < 8; round += 1) {
    const targets = analyze(current)
      .diagnostics.filter((item) => item.message.startsWith(NUMBER_CONDITION))
      .toSorted((left, right) => right.span.start - left.span.start);
    if (targets.length === 0) return current;
    let last = Infinity;
    for (const target of targets) {
      if (target.span.end > last) continue;
      const text = current.slice(target.span.start, target.span.end);
      current = `${current.slice(0, target.span.start)}!missing(${text})${current.slice(target.span.end)}`;
      last = target.span.start;
    }
  }
  return current;
};

export const importPine = (
  source: string,
  options: PineImportOptions = {},
): PineImportResult => {
  const translator = new PineTranslator();
  const classic = repairConditions(translator.translate(source));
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
