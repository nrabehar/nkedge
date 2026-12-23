export interface SubjectRef {
  type: string;
  relation: string;
  wildcard: boolean;
}

export type Expr =
  | { op: 'ref'; name: string }
  | { op: 'arrow'; relation: string; permission: string }
  | { op: 'union'; children: Expr[] }
  | { op: 'intersection'; children: Expr[] }
  | { op: 'exclusion'; base: Expr; subtract: Expr };

export interface RelationDef {
  name: string;
  subjects: SubjectRef[];
  derived: boolean;
}

interface PermissionDef {
  name: string;
  expr: Expr;
}

export interface Definition {
  name: string;
  relations: Map<string, RelationDef>;
  permissions: Map<string, PermissionDef>;
}

export interface AuthzModel {
  definitions: Map<string, Definition>;
}

export const WILDCARD = '*';

export const subjectRefLabel = (ref: SubjectRef): string => {
  if (ref.wildcard) return `${ref.type}:${WILDCARD}`;
  return ref.relation ? `${ref.type}#${ref.relation}` : ref.type;
};
