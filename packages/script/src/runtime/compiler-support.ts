import { formatValue } from '../stdlib/text';
import type { Expression, Statement } from '../syntax/ast';
import type { Impl } from './context';
import { type OutputRuntime } from './output-runtime';
import { type Value } from './value';

export const NORMAL = 0;
export const BREAK = 1;
export const CONTINUE = 2;
export const RETURN = 3;

export interface Frame {
  slots: Value[];
  flow: number;
  result: Value;
}

export type Eval = (frame: Frame) => Value;

export interface Unit {
  slots: Map<number, number>;
  count: number;
}

export class ScriptRuntimeError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export interface CompiledScript {
  step(bar: number): void;
  restep(bar: number): void;
  value(): Value;
  outputs: OutputRuntime;
}

export interface InnerProgram {
  statements: readonly Statement[];
  result: Expression;
  rewindable: boolean;
}

export interface Site {
  create: () => Impl;
  impl: Impl;
  log: Value[][];
  last: number;
  stale: boolean;
}

export interface CompileOptions {
  maxLoopIterations: number;
}

export const newFrame = (count: number): Frame => ({
  slots: Array.from({ length: count }, () => undefined),
  flow: NORMAL,
  result: undefined,
});

export const textOf = (value: Value): string =>
  typeof value === 'string' ? value : formatValue(value);

export const ARITHMETIC: Readonly<
  Record<string, (a: number, b: number) => number | boolean>
> = {
  '+': (a, b) => a + b,
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/': (a, b) => a / b,
  '%': (a, b) => a % b,
  '<': (a, b) => a < b,
  '<=': (a, b) => a <= b,
  '>': (a, b) => a > b,
  '>=': (a, b) => a >= b,
};
