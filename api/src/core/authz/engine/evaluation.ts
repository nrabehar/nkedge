import type { AuthzModel, Definition, Expr } from '../model/model.types';
import {
  AuthzEvaluationError,
  allowedByModel,
  assertMember,
  definitionOf,
  groupBy,
  localRelations,
} from './model-walk';
import { WILDCARD } from '../model/model.types';
import type { Subject, Tuple, TupleSource } from './tuples';

interface Result {
  allowed: Set<string>;
  tainted: boolean;
}

const DEFAULT_MAX_DEPTH = 32;

const unique = (ids: string[]): string[] => [...new Set(ids)];

export class Evaluation {
  private readonly memo = new Map<string, boolean>();
  private readonly active = new Set<string>();
  private readonly matched = new Map<string, Tuple[]>();
  private readonly walked = new Map<string, Tuple[]>();

  constructor(
    private readonly model: AuthzModel,
    private readonly source: TupleSource,
    private readonly subject: Subject,
    private readonly maxDepth = DEFAULT_MAX_DEPTH,
  ) {}

  async allowed(
    type: string,
    ids: string[],
    name: string,
  ): Promise<Set<string>> {
    assertMember(definitionOf(this.model, type), name);
    const result = await this.check(type, unique(ids), name, 0);
    return result.allowed;
  }

  private key(type: string, id: string, name: string): string {
    return `${type}:${id}#${name}`;
  }

  private async check(
    type: string,
    ids: string[],
    name: string,
    depth: number,
  ): Promise<Result> {
    if (depth > this.maxDepth) {
      throw new AuthzEvaluationError(
        'depth_exceeded',
        `evaluation of ${type}#${name} went deeper than ${this.maxDepth}`,
      );
    }
    const definition = definitionOf(this.model, type);
    const allowed = new Set<string>();
    let tainted = false;
    const pending: string[] = [];
    for (const id of ids) {
      const key = this.key(type, id, name);
      const known = this.memo.get(key);
      if (known !== undefined) {
        if (known) allowed.add(id);
        continue;
      }
      if (this.active.has(key)) {
        tainted = true;
        continue;
      }
      pending.push(id);
    }
    if (pending.length === 0) return { allowed, tainted };

    const keys = pending.map((id) => this.key(type, id, name));
    for (const key of keys) this.active.add(key);
    try {
      const result = await this.member(definition, pending, name, depth);
      for (const id of pending) {
        const key = this.key(type, id, name);
        if (result.allowed.has(id)) {
          allowed.add(id);
          this.memo.set(key, true);
        } else if (!result.tainted) {
          this.memo.set(key, false);
        }
      }
      tainted ||= result.tainted;
    } finally {
      for (const key of keys) this.active.delete(key);
    }
    return { allowed, tainted };
  }

  private async member(
    definition: Definition,
    ids: string[],
    name: string,
    depth: number,
  ): Promise<Result> {
    if (definition.relations.has(name)) {
      return this.relation(definition, ids, name, depth);
    }
    const permission = definition.permissions.get(name);
    if (!permission) {
      throw new AuthzEvaluationError(
        'unknown_member',
        `unknown "${definition.name}#${name}"`,
      );
    }
    await this.load(definition.name, ids, localRelations(definition, name));
    return this.expr(definition, ids, permission.expr, depth);
  }

  private async load(
    type: string,
    ids: string[],
    relations: string[],
  ): Promise<void> {
    const missingIds = new Set<string>();
    const missingRelations = new Set<string>();
    for (const id of ids) {
      for (const relation of relations) {
        if (!this.matched.has(`${type}|${id}|${relation}`)) {
          missingIds.add(id);
          missingRelations.add(relation);
        }
      }
    }
    if (missingIds.size === 0) return;
    const tuples = await this.source.matching(
      type,
      [...missingIds],
      [...missingRelations],
      this.subject,
    );
    for (const id of missingIds) {
      for (const relation of missingRelations) {
        const key = `${type}|${id}|${relation}`;
        if (!this.matched.has(key)) this.matched.set(key, []);
      }
    }
    for (const tuple of tuples) {
      this.matched
        .get(`${type}|${tuple.objectId}|${tuple.relation}`)
        ?.push(tuple);
    }
  }

  private async relation(
    definition: Definition,
    ids: string[],
    name: string,
    depth: number,
  ): Promise<Result> {
    const relation = definition.relations.get(name);
    if (!relation) return { allowed: new Set(), tainted: false };
    await this.load(definition.name, ids, [name]);

    const allowed = new Set<string>();
    const usersets: Tuple[] = [];
    for (const id of ids) {
      for (const tuple of this.matched.get(
        `${definition.name}|${id}|${name}`,
      ) ?? []) {
        if (!allowedByModel(relation, tuple)) continue;
        if (tuple.subjectRelation) {
          usersets.push(tuple);
          continue;
        }
        if (
          tuple.subjectType === this.subject.type &&
          (tuple.subjectId === this.subject.id || tuple.subjectId === WILDCARD)
        ) {
          allowed.add(id);
        }
      }
    }

    let tainted = false;
    const groups = groupBy(
      usersets.filter((tuple) => !allowed.has(tuple.objectId)),
      (tuple) => `${tuple.subjectType}#${tuple.subjectRelation}`,
    );
    for (const tuples of groups.values()) {
      const [first] = tuples;
      if (!first) continue;
      const result = await this.check(
        first.subjectType,
        unique(tuples.map((tuple) => tuple.subjectId)),
        first.subjectRelation,
        depth + 1,
      );
      tainted ||= result.tainted;
      for (const tuple of tuples) {
        if (result.allowed.has(tuple.subjectId)) allowed.add(tuple.objectId);
      }
    }
    return { allowed, tainted };
  }

  private async walk(
    definition: Definition,
    ids: string[],
    relationName: string,
  ): Promise<Tuple[]> {
    const relation = definition.relations.get(relationName);
    if (!relation) return [];
    const missing = ids.filter(
      (id) => !this.walked.has(`${definition.name}|${id}|${relationName}`),
    );
    if (missing.length > 0) {
      const tuples = await this.source.related(
        definition.name,
        missing,
        relationName,
      );
      for (const id of missing) {
        this.walked.set(`${definition.name}|${id}|${relationName}`, []);
      }
      for (const tuple of tuples) {
        this.walked
          .get(`${definition.name}|${tuple.objectId}|${relationName}`)
          ?.push(tuple);
      }
    }
    return ids
      .flatMap(
        (id) =>
          this.walked.get(`${definition.name}|${id}|${relationName}`) ?? [],
      )
      .filter(
        (tuple) =>
          !tuple.subjectRelation &&
          tuple.subjectId !== WILDCARD &&
          allowedByModel(relation, tuple),
      );
  }

  private async expr(
    definition: Definition,
    ids: string[],
    expr: Expr,
    depth: number,
  ): Promise<Result> {
    switch (expr.op) {
      case 'ref':
        return this.check(definition.name, ids, expr.name, depth + 1);
      case 'arrow': {
        const tuples = await this.walk(definition, ids, expr.relation);
        const allowed = new Set<string>();
        let tainted = false;
        for (const group of groupBy(
          tuples,
          (tuple) => tuple.subjectType,
        ).values()) {
          const [first] = group;
          if (!first) continue;
          const result = await this.check(
            first.subjectType,
            unique(group.map((tuple) => tuple.subjectId)),
            expr.permission,
            depth + 1,
          );
          tainted ||= result.tainted;
          for (const tuple of group) {
            if (result.allowed.has(tuple.subjectId))
              allowed.add(tuple.objectId);
          }
        }
        return { allowed, tainted };
      }
      case 'union': {
        const allowed = new Set<string>();
        let tainted = false;
        let remaining = ids;
        for (const child of expr.children) {
          if (remaining.length === 0) break;
          const result = await this.expr(definition, remaining, child, depth);
          tainted ||= result.tainted;
          for (const id of result.allowed) allowed.add(id);
          remaining = remaining.filter((id) => !allowed.has(id));
        }
        return { allowed, tainted };
      }
      case 'intersection': {
        let current = ids;
        let tainted = false;
        for (const child of expr.children) {
          if (current.length === 0) break;
          const result = await this.expr(definition, current, child, depth);
          tainted ||= result.tainted;
          current = current.filter((id) => result.allowed.has(id));
        }
        return { allowed: new Set(current), tainted };
      }
      default: {
        const base = await this.expr(definition, ids, expr.base, depth);
        if (base.allowed.size === 0) return base;
        const subtract = await this.expr(
          definition,
          [...base.allowed],
          expr.subtract,
          depth,
        );
        if (subtract.tainted) return { allowed: new Set(), tainted: true };
        return {
          allowed: new Set(
            [...base.allowed].filter((id) => !subtract.allowed.has(id)),
          ),
          tainted: base.tainted,
        };
      }
    }
  }
}
