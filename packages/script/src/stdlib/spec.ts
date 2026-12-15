import type { Impl, CallContext } from '../runtime/context';
import type { Value } from '../runtime/value';
import type { Qualifier } from '../syntax/ast';
import type { Type } from '../semantic/types';

export interface ParamSpec {
  name: string;
  type: Type;
  needs: Qualifier;
  optional: boolean;
}

type ReturnSpec = Type | ((args: readonly Type[]) => Type);

export interface FunctionSpec {
  name: string;
  category: string;
  summary: string;
  params: readonly ParamSpec[];
  rest?: ParamSpec;
  returns: ReturnSpec;
  result: Qualifier | 'args';
  stateful: boolean;
  create: () => Impl;
}

export interface ValueSpec {
  name: string;
  category: string;
  summary: string;
  type: Type;
  qualifier: Qualifier;
  read: (context: CallContext) => Value;
  history?: (context: CallContext, offset: number) => Value;
}

export const required = (
  name: string,
  type: Type,
  needs: Qualifier = 'bar',
): ParamSpec => ({
  name,
  type,
  needs,
  optional: false,
});

export const optional = (
  name: string,
  type: Type,
  needs: Qualifier = 'bar',
): ParamSpec => ({
  name,
  type,
  needs,
  optional: true,
});

export const pure =
  (impl: Impl): (() => Impl) =>
  () =>
    impl;
