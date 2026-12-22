import type { Qualifier, TypeNode } from '../syntax/ast';

export type PrimitiveName =
  | 'int'
  | 'number'
  | 'bool'
  | 'text'
  | 'color'
  | 'void';

export type Type =
  | { kind: 'primitive'; name: PrimitiveName }
  | { kind: 'list'; element: Type }
  | { kind: 'tuple'; elements: readonly Type[] }
  | { kind: 'record'; name: string }
  | { kind: 'none' }
  | { kind: 'any' };

const primitive = (name: PrimitiveName): Type => ({ kind: 'primitive', name });

export const INT = primitive('int');
export const NUMBER = primitive('number');
export const BOOL = primitive('bool');
export const TEXT = primitive('text');
export const COLOR = primitive('color');
export const VOID = primitive('void');
export const NONE: Type = { kind: 'none' };
export const ANY: Type = { kind: 'any' };

export const listOf = (element: Type): Type => ({ kind: 'list', element });
export const recordOf = (name: string): Type => ({ kind: 'record', name });
export const tupleOf = (elements: readonly Type[]): Type => ({
  kind: 'tuple',
  elements,
});

const NAMED: Readonly<Record<string, Type>> = {
  int: INT,
  number: NUMBER,
  bool: BOOL,
  text: TEXT,
  color: COLOR,
};

export const typeToString = (type: Type): string => {
  switch (type.kind) {
    case 'primitive':
      return type.name;
    case 'list':
      return `list<${typeToString(type.element)}>`;
    case 'tuple':
      return `(${type.elements.map(typeToString).join(', ')})`;
    case 'record':
      return type.name;
    case 'none':
      return 'none';
    default:
      return 'any';
  }
};

export const isPrimitive = (type: Type, name: PrimitiveName): boolean =>
  type.kind === 'primitive' && type.name === name;

export const isNumeric = (type: Type): boolean =>
  isPrimitive(type, 'int') || isPrimitive(type, 'number');

const sameType = (a: Type, b: Type): boolean =>
  typeToString(a) === typeToString(b);

export const isAssignable = (to: Type, from: Type): boolean => {
  if (to.kind === 'any' || from.kind === 'any') return true;
  if (from.kind === 'none') return !isPrimitive(to, 'bool');
  if (isPrimitive(to, 'number') && isPrimitive(from, 'int')) return true;
  if (to.kind === 'list' && from.kind === 'list')
    return isAssignable(to.element, from.element);
  if (to.kind === 'tuple' && from.kind === 'tuple') {
    return (
      to.elements.length === from.elements.length &&
      to.elements.every((element, index) => {
        const source = from.elements[index];
        return source !== undefined && isAssignable(element, source);
      })
    );
  }
  return sameType(to, from);
};

export const unify = (a: Type, b: Type): Type | undefined => {
  if (a.kind === 'any') return b;
  if (b.kind === 'any') return a;
  if (a.kind === 'none') return isPrimitive(b, 'bool') ? undefined : b;
  if (b.kind === 'none') return isPrimitive(a, 'bool') ? undefined : a;
  if (isAssignable(a, b)) return a;
  if (isAssignable(b, a)) return b;
  return undefined;
};

export const resolveTypeNode = (
  node: TypeNode,
  records: ReadonlySet<string> = new Set(),
): Type | undefined => {
  let base: Type | undefined;
  if (node.name === 'list' && node.typeArgs.length === 1) {
    const argument = node.typeArgs[0];
    const element = argument ? resolveTypeNode(argument, records) : undefined;
    base = element ? listOf(element) : undefined;
  } else {
    base =
      NAMED[node.name] ??
      (records.has(node.name) ? recordOf(node.name) : undefined);
  }
  for (let depth = 0; base && depth < node.arrayDepth; depth += 1)
    base = listOf(base);
  return base;
};

const RANK: Readonly<Record<Qualifier, number>> = {
  const: 0,
  param: 1,
  run: 2,
  bar: 3,
};

export const compareQualifiers = (a: Qualifier, b: Qualifier): number =>
  RANK[a] - RANK[b];

export const maxQualifier = (a: Qualifier, b: Qualifier): Qualifier =>
  compareQualifiers(a, b) >= 0 ? a : b;

export const minQualifier = (a: Qualifier, b: Qualifier): Qualifier =>
  compareQualifiers(a, b) <= 0 ? a : b;

export const QUALIFIER_LABEL: Readonly<Record<Qualifier, string>> = {
  const: 'a constant',
  param: 'fixed by the parameters',
  run: 'fixed for the whole run',
  bar: 'changing bar by bar',
};
