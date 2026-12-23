import { WILDCARD, type AuthzModel, type Expr } from '../model/model.types';
import {
  AuthzEvaluationError,
  allowedByModel,
  assertMember,
  definitionOf,
} from './model-walk';
import { subjectLabel, type Subject, type TupleSource } from './tuples';

export interface ExplainNode {
  kind:
    | 'relation'
    | 'permission'
    | 'direct'
    | 'wildcard'
    | 'userset'
    | 'arrow'
    | 'union'
    | 'intersection'
    | 'exclusion'
    | 'cycle';
  label: string;
  allowed: boolean;
  children: ExplainNode[];
}

export interface ExpandNode {
  kind:
    | 'relation'
    | 'permission'
    | 'subject'
    | 'arrow'
    | 'union'
    | 'intersection'
    | 'exclusion'
    | 'cycle'
    | 'truncated';
  label: string;
  children: ExpandNode[];
}

const MAX_DEPTH = 32;
const MAX_EXPAND_SUBJECTS = 500;

const exprLabel = (expr: Expr): string => {
  switch (expr.op) {
    case 'ref':
      return expr.name;
    case 'arrow':
      return `${expr.relation}->${expr.permission}`;
    case 'union':
      return expr.children.map(exprLabel).join(' + ');
    case 'intersection':
      return expr.children.map(exprLabel).join(' & ');
    default:
      return `${exprLabel(expr.base)} - ${exprLabel(expr.subtract)}`;
  }
};

export class Explainer {
  constructor(
    private readonly model: AuthzModel,
    private readonly source: TupleSource,
  ) {}

  async explain(
    subject: Subject,
    type: string,
    id: string,
    name: string,
  ): Promise<ExplainNode> {
    assertMember(definitionOf(this.model, type), name);
    return this.member(subject, type, id, name, 0, new Set());
  }

  private async member(
    subject: Subject,
    type: string,
    id: string,
    name: string,
    depth: number,
    trail: Set<string>,
  ): Promise<ExplainNode> {
    const key = `${type}:${id}#${name}`;
    if (depth > MAX_DEPTH) {
      throw new AuthzEvaluationError('depth_exceeded', `${key} is too deep`);
    }
    if (trail.has(key)) {
      return { kind: 'cycle', label: key, allowed: false, children: [] };
    }
    const nextTrail = new Set(trail).add(key);
    const definition = definitionOf(this.model, type);
    const relation = definition.relations.get(name);
    if (relation) {
      const tuples = (
        await this.source.matching(type, [id], [name], subject)
      ).filter((tuple) => allowedByModel(relation, tuple));
      const children: ExplainNode[] = [];
      for (const tuple of tuples) {
        if (tuple.subjectRelation) {
          const inner = await this.member(
            subject,
            tuple.subjectType,
            tuple.subjectId,
            tuple.subjectRelation,
            depth + 1,
            nextTrail,
          );
          children.push({
            kind: 'userset',
            label: subjectLabel(tuple),
            allowed: inner.allowed,
            children: [inner],
          });
        } else if (tuple.subjectType === subject.type) {
          if (tuple.subjectId === subject.id) {
            children.push({
              kind: 'direct',
              label: subjectLabel(tuple),
              allowed: true,
              children: [],
            });
          } else if (tuple.subjectId === WILDCARD) {
            children.push({
              kind: 'wildcard',
              label: subjectLabel(tuple),
              allowed: true,
              children: [],
            });
          }
        }
      }
      return {
        kind: 'relation',
        label: key,
        allowed: children.some((child) => child.allowed),
        children,
      };
    }
    const permission = definition.permissions.get(name);
    if (!permission) {
      throw new AuthzEvaluationError('unknown_member', `unknown ${key}`);
    }
    const inner = await this.expr(
      subject,
      type,
      id,
      permission.expr,
      depth,
      nextTrail,
    );
    return {
      kind: 'permission',
      label: key,
      allowed: inner.allowed,
      children: [inner],
    };
  }

  private async expr(
    subject: Subject,
    type: string,
    id: string,
    expr: Expr,
    depth: number,
    trail: Set<string>,
  ): Promise<ExplainNode> {
    switch (expr.op) {
      case 'ref':
        return this.member(subject, type, id, expr.name, depth + 1, trail);
      case 'arrow': {
        const definition = definitionOf(this.model, type);
        const relation = definition.relations.get(expr.relation);
        const tuples = relation
          ? (await this.source.related(type, [id], expr.relation)).filter(
              (tuple) =>
                !tuple.subjectRelation &&
                tuple.subjectId !== WILDCARD &&
                allowedByModel(relation, tuple),
            )
          : [];
        const children: ExplainNode[] = [];
        for (const tuple of tuples) {
          children.push(
            await this.member(
              subject,
              tuple.subjectType,
              tuple.subjectId,
              expr.permission,
              depth + 1,
              trail,
            ),
          );
        }
        return {
          kind: 'arrow',
          label: `${type}:${id} ${exprLabel(expr)}`,
          allowed: children.some((child) => child.allowed),
          children,
        };
      }
      case 'union':
      case 'intersection': {
        const children: ExplainNode[] = [];
        for (const child of expr.children) {
          children.push(
            await this.expr(subject, type, id, child, depth, trail),
          );
        }
        const allowed =
          expr.op === 'union'
            ? children.some((child) => child.allowed)
            : children.every((child) => child.allowed);
        return { kind: expr.op, label: exprLabel(expr), allowed, children };
      }
      default: {
        const base = await this.expr(
          subject,
          type,
          id,
          expr.base,
          depth,
          trail,
        );
        const subtract = await this.expr(
          subject,
          type,
          id,
          expr.subtract,
          depth,
          trail,
        );
        const cycle = (node: ExplainNode): boolean =>
          node.kind === 'cycle' || node.children.some(cycle);
        return {
          kind: 'exclusion',
          label: exprLabel(expr),
          allowed: base.allowed && !subtract.allowed && !cycle(subtract),
          children: [base, subtract],
        };
      }
    }
  }

  async expand(type: string, id: string, name: string): Promise<ExpandNode> {
    assertMember(definitionOf(this.model, type), name);
    const budget = { left: MAX_EXPAND_SUBJECTS };
    return this.expandMember(type, id, name, 0, new Set(), budget);
  }

  private async expandMember(
    type: string,
    id: string,
    name: string,
    depth: number,
    trail: Set<string>,
    budget: { left: number },
  ): Promise<ExpandNode> {
    const key = `${type}:${id}#${name}`;
    if (trail.has(key)) return { kind: 'cycle', label: key, children: [] };
    if (depth > MAX_DEPTH || budget.left <= 0) {
      return { kind: 'truncated', label: key, children: [] };
    }
    const nextTrail = new Set(trail).add(key);
    const definition = definitionOf(this.model, type);
    const relation = definition.relations.get(name);
    if (relation) {
      const tuples = (await this.source.related(type, [id], name)).filter(
        (tuple) => allowedByModel(relation, tuple),
      );
      const children: ExpandNode[] = [];
      for (const tuple of tuples) {
        if (budget.left <= 0) {
          children.push({ kind: 'truncated', label: key, children: [] });
          break;
        }
        budget.left -= 1;
        if (tuple.subjectRelation) {
          children.push(
            await this.expandMember(
              tuple.subjectType,
              tuple.subjectId,
              tuple.subjectRelation,
              depth + 1,
              nextTrail,
              budget,
            ),
          );
        } else {
          children.push({
            kind: 'subject',
            label: subjectLabel(tuple),
            children: [],
          });
        }
      }
      return { kind: 'relation', label: key, children };
    }
    const permission = definition.permissions.get(name);
    if (!permission) {
      throw new AuthzEvaluationError('unknown_member', `unknown ${key}`);
    }
    return {
      kind: 'permission',
      label: key,
      children: [
        await this.expandExpr(
          type,
          id,
          permission.expr,
          depth,
          nextTrail,
          budget,
        ),
      ],
    };
  }

  private async expandExpr(
    type: string,
    id: string,
    expr: Expr,
    depth: number,
    trail: Set<string>,
    budget: { left: number },
  ): Promise<ExpandNode> {
    switch (expr.op) {
      case 'ref':
        return this.expandMember(type, id, expr.name, depth + 1, trail, budget);
      case 'arrow': {
        const tuples = await this.source.related(type, [id], expr.relation);
        const children: ExpandNode[] = [];
        for (const tuple of tuples) {
          if (tuple.subjectRelation || tuple.subjectId === WILDCARD) continue;
          children.push(
            await this.expandMember(
              tuple.subjectType,
              tuple.subjectId,
              expr.permission,
              depth + 1,
              trail,
              budget,
            ),
          );
        }
        return { kind: 'arrow', label: exprLabel(expr), children };
      }
      case 'union':
      case 'intersection': {
        const children: ExpandNode[] = [];
        for (const child of expr.children) {
          children.push(
            await this.expandExpr(type, id, child, depth, trail, budget),
          );
        }
        return { kind: expr.op, label: exprLabel(expr), children };
      }
      default:
        return {
          kind: 'exclusion',
          label: exprLabel(expr),
          children: [
            await this.expandExpr(type, id, expr.base, depth, trail, budget),
            await this.expandExpr(
              type,
              id,
              expr.subtract,
              depth,
              trail,
              budget,
            ),
          ],
        };
    }
  }
}
