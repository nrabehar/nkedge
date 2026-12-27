import { analyze, hasErrors, type Analysis } from '@nkedge/script';

import type { AlertCondition, ConditionOf } from './alert-conditions';

export const compileScript = (
  condition: Pick<ConditionOf<'indicator'>, 'script' | 'libraries'>,
): Analysis | undefined => {
  const analysis = analyze(
    condition.script,
    (name) => condition.libraries[name],
  );
  return hasErrors(analysis) ? undefined : analysis;
};

export const scriptProblem = (
  condition: AlertCondition,
): string | undefined => {
  if (condition.kind !== 'indicator') return undefined;
  const analysis = compileScript(condition);
  if (!analysis) return 'script_invalid';
  const wanted = condition.source === 'alerts' ? ['alert'] : ['enter', 'exit'];
  const found = analysis.outputs.some(
    (output) =>
      wanted.includes(output.kind) &&
      (condition.title === undefined || output.title === condition.title),
  );
  return found ? undefined : 'script_without_alert';
};
