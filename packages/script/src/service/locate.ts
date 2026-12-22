import type { Span } from '../syntax/source';

export interface Located {
  id: number;
  span: Span;
  kind?: string;
}

const isLocated = (value: unknown): value is Located =>
  typeof value === 'object' &&
  value !== null &&
  typeof Reflect.get(value, 'id') === 'number' &&
  typeof Reflect.get(value, 'span') === 'object';

const childrenOf = (node: object): Located[] =>
  Object.entries(node).flatMap(([key, value]) => {
    if (key === 'span') return [];
    if (Array.isArray(value)) return value.filter(isLocated);
    return isLocated(value) ? [value] : [];
  });

export const calleeOf = (node: object): Located | undefined => {
  const callee: unknown = Reflect.get(node, 'callee');
  return isLocated(callee) ? callee : undefined;
};

export const walk = (node: Located, visit: (node: Located) => void): void => {
  visit(node);
  for (const child of childrenOf(node)) walk(child, visit);
};

const contains = (span: Span, offset: number): boolean =>
  span.start <= offset && offset <= span.end;

export const pathAt = (root: Located, offset: number): Located[] => {
  const path: Located[] = [];
  let current: Located | undefined = root;
  while (current) {
    path.push(current);
    let best: Located | undefined;
    for (const child of childrenOf(current)) {
      if (!contains(child.span, offset)) continue;
      if (child.span.end <= child.span.start) continue;
      if (
        !best ||
        child.span.end - child.span.start < best.span.end - best.span.start
      ) {
        best = child;
      }
    }
    current = best;
  }
  return path;
};
