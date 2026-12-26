import {
  analyze,
  hasErrors,
  libraryName,
  resolveParams,
  type Analysis,
  type Value,
} from '@nkedge/script';

export interface ModelSource {
  id: string;
  name: string;
  source: string;
  params: Readonly<Record<string, Value>>;
  resolutions: readonly string[];
}

export interface CompiledModel {
  id: string;
  name: string;
  resolutions: readonly string[];
  analysis: Analysis;
  source: string;
  params: Record<string, Value>;
  libraries: Record<string, string>;
}

export type CompileOutcome =
  | { ok: true; model: CompiledModel }
  | { ok: false; reason: 'compile_error' | 'not_a_strategy'; detail: string };

export const libraryIndex = (
  sources: readonly string[],
): Map<string, string> => {
  const index = new Map<string, string>();
  for (const source of sources) {
    const name = libraryName(source);
    if (name !== undefined) index.set(name, source);
  }
  return index;
};

export const compileModel = (
  model: ModelSource,
  libraries: ReadonlyMap<string, string>,
): CompileOutcome => {
  const used: Record<string, string> = {};
  const analysis = analyze(model.source, (name) => {
    const source = libraries.get(name);
    if (source !== undefined) used[name] = source;
    return source;
  });
  if (hasErrors(analysis)) {
    const first = analysis.diagnostics.find(
      (item) => item.severity === 'error',
    );
    return {
      ok: false,
      reason: 'compile_error',
      detail: first?.message ?? 'the script does not compile',
    };
  }
  if (analysis.script.kind !== 'strategy') {
    return {
      ok: false,
      reason: 'not_a_strategy',
      detail: `the script is ${analysis.script.kind}`,
    };
  }
  return {
    ok: true,
    model: {
      id: model.id,
      name: model.name,
      resolutions: model.resolutions,
      analysis,
      source: model.source,
      params: resolveParams(analysis.params, model.params),
      libraries: used,
    },
  };
};
