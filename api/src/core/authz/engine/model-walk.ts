import {
  WILDCARD,
  type AuthzModel,
  type Definition,
  type Expr,
  type RelationDef,
} from '../model/model.types';
import type { Tuple } from './tuples';

export class AuthzEvaluationError extends Error {
  constructor(
    readonly code: 'unknown_type' | 'unknown_member' | 'depth_exceeded',
    message: string,
  ) {
    super(message);
    this.name = 'AuthzEvaluationError';
  }
}

export const definitionOf = (model: AuthzModel, type: string): Definition => {
  const definition = model.definitions.get(type);
  if (!definition) {
    throw new AuthzEvaluationError('unknown_type', `unknown type "${type}"`);
  }
  return definition;
};

export const assertMember = (definition: Definition, name: string): void => {
  if (!definition.relations.has(name) && !definition.permissions.has(name)) {
    throw new AuthzEvaluationError(
      'unknown_member',
      `unknown "${definition.name}#${name}"`,
    );
  }
};

export const allowedByModel = (relation: RelationDef, tuple: Tuple): boolean =>
  relation.subjects.some((ref) => {
    if (ref.type !== tuple.subjectType) return false;
    if (tuple.subjectRelation) return ref.relation === tuple.subjectRelation;
    if (tuple.subjectId === WILDCARD) return ref.wildcard;
    return !ref.wildcard && !ref.relation;
  });

export const localRelations = (
  definition: Definition,
  name: string,
): string[] => {
  const found = new Set<string>();
  const seen = new Set<string>();
  const walk = (expr: Expr): void => {
    switch (expr.op) {
      case 'ref':
        visit(expr.name);
        return;
      case 'arrow':
        return;
      case 'union':
      case 'intersection':
        expr.children.forEach(walk);
        return;
      case 'exclusion':
        walk(expr.base);
        walk(expr.subtract);
    }
  };
  const visit = (member: string): void => {
    if (seen.has(member)) return;
    seen.add(member);
    if (definition.relations.has(member)) {
      found.add(member);
      return;
    }
    const permission = definition.permissions.get(member);
    if (permission) walk(permission.expr);
  };
  visit(name);
  return [...found];
};

export const groupBy = <T>(
  items: T[],
  keyOf: (item: T) => string,
): Map<string, T[]> => {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return groups;
};
