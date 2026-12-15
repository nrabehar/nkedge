import type { Argument, Expression } from '../syntax/ast';
import type { DiagnosticBag } from '../syntax/diagnostics';
import type { Span } from '../syntax/source';
import type { ParamSpec } from '../stdlib/spec';

export interface BoundArguments {
  ordered: (Expression | undefined)[];
  rest: Expression[];
}

export interface FormalParameter {
  name: string;
  optional: boolean;
}

export const bindArguments = (
  functionName: string,
  params: readonly FormalParameter[],
  rest: ParamSpec | undefined,
  receiver: Expression | undefined,
  args: readonly Argument[],
  span: Span,
  diagnostics: DiagnosticBag,
): BoundArguments | undefined => {
  const ordered: (Expression | undefined)[] = params.map(() => undefined);
  const extra: Expression[] = [];
  let failed = false;
  const fail = (message: string, at: Span): void => {
    diagnostics.error('S030', message, at);
    failed = true;
  };

  const positional: Expression[] = receiver ? [receiver] : [];
  const named: Argument[] = [];
  for (const argument of args) {
    if (argument.name === undefined) {
      if (named.length > 0)
        fail(
          'Positional arguments must come before named arguments',
          argument.span,
        );
      positional.push(argument.value);
    } else {
      named.push(argument);
    }
  }

  positional.forEach((value, index) => {
    if (index < params.length) ordered[index] = value;
    else if (rest) extra.push(value);
    else
      fail(
        `'${functionName}' takes at most ${params.length} arguments`,
        value.span,
      );
  });

  for (const argument of named) {
    const index = params.findIndex((param) => param.name === argument.name);
    if (index < 0) {
      fail(
        `'${functionName}' has no parameter named '${argument.name}'`,
        argument.span,
      );
    } else if (ordered[index] !== undefined) {
      fail(`Parameter '${argument.name}' is given twice`, argument.span);
    } else {
      ordered[index] = argument.value;
    }
  }

  params.forEach((param, index) => {
    if (!param.optional && ordered[index] === undefined) {
      fail(`'${functionName}' is missing the argument '${param.name}'`, span);
    }
  });

  return failed ? undefined : { ordered, rest: extra };
};
