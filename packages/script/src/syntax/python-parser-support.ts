import type { VariableDeclaration } from './ast';

export interface Scope {
  barrier: boolean;
  names: Map<string, VariableDeclaration | undefined>;
}

export const CLASSIC_WORDS: Readonly<Record<string, string>> = {
  let: 'write name = value',
  fn: 'write def name(...):',
  type: 'write class Name:',
  param: 'write name = input(default, ...)',
  input: 'write name = input(default, ...)',
};

export const NOT_PRECEDENCE = 5;
