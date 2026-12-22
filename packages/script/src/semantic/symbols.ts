import type {
  Expression,
  FunctionDeclaration,
  OutputKind,
  OutputStatement,
  Program,
  Qualifier,
  ScriptKind,
} from '../syntax/ast';
import type { Diagnostic } from '../syntax/diagnostics';
import type { SourceFile } from '../syntax/source';
import type { Value } from '../runtime/value';
import type { FunctionSpec, ValueSpec } from '../stdlib/spec';
import type { StrategySettings } from './strategy-settings';
import type { Type } from './types';

export type VariableOrigin = 'let' | 'mut' | 'parameter' | 'argument' | 'loop';

export interface VariableSymbol {
  kind: 'variable';
  id: number;
  name: string;
  origin: VariableOrigin;
  type: Type;
  qualifier: Qualifier;
  global: boolean;
  history: boolean;
  defining: boolean;
  polymorphic: boolean;
  requirement: Qualifier | undefined;
}

export interface FunctionSymbol {
  kind: 'function';
  id: number;
  name: string;
  declaration: FunctionDeclaration;
  params: VariableSymbol[];
  returnType: Type;
  resultQualifier: Qualifier;
  resultParams: readonly VariableSymbol[];
  stateful: boolean;
  state: 'pending' | 'checking' | 'done';
}

interface RecordField {
  name: string;
  type: Type;
  defaultValue: Expression | undefined;
}

export interface RecordSymbol {
  kind: 'record';
  name: string;
  fields: RecordField[];
}

export type Resolution =
  | { kind: 'record'; symbol: RecordSymbol }
  | { kind: 'variable'; symbol: VariableSymbol }
  | { kind: 'value'; spec: ValueSpec }
  | { kind: 'function'; symbol: FunctionSymbol }
  | { kind: 'builtin'; spec: FunctionSpec };

export interface ExprInfo {
  type: Type;
  qualifier: Qualifier;
  params: readonly VariableSymbol[];
}

export interface CallInfo {
  callee: Resolution;
  args: (Expression | undefined)[];
  rest: Expression[];
}

export type ParamKind =
  | 'int'
  | 'number'
  | 'bool'
  | 'text'
  | 'color'
  | 'source'
  | 'choice'
  | 'percent'
  | 'session';

export interface ParamDefinition {
  name: string;
  label: string;
  kind: ParamKind;
  defaultValue: Value;
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
  group?: string;
  inline?: string;
  tab?: string;
  tooltip?: string;
}

export interface OutputPlan {
  id: number;
  kind: OutputKind;
  statement: OutputStatement;
  title: string;
  props: Record<string, Value>;
  dynamic: Record<string, Expression>;
}

export interface ScriptInfo {
  kind: ScriptKind;
  title: string;
  short: string;
  overlay: boolean;
  precision: number | undefined;
  strategy: StrategySettings | undefined;
}

export type AnchorAxis = 'price' | 'time';

export interface AnchorLock {
  axis: AnchorAxis;
  along: string;
}

export interface Analysis {
  source: SourceFile;
  program: Program;
  script: ScriptInfo;
  info: ReadonlyMap<number, ExprInfo>;
  resolutions: ReadonlyMap<number, Resolution>;
  calls: ReadonlyMap<number, CallInfo>;
  declarations: ReadonlyMap<number, readonly VariableSymbol[]>;
  functions: ReadonlyMap<number, FunctionSymbol>;
  fields: ReadonlyMap<number, number>;
  enums: ReadonlyMap<number, string>;
  params: readonly ParamDefinition[];
  outputs: readonly OutputPlan[];
  anchors: readonly string[];
  locks: Readonly<Record<string, AnchorLock>>;
  diagnostics: readonly Diagnostic[];
}
