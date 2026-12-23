import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';

import { badRequest, conflict, forbidden } from '@common/errors/api.errors';
import { PrismaService } from '@core/database/prisma.service';
import { scopeAllows, subjectOf, type Principal } from '@core/auth/principal';
import type { Prisma } from '$prisma/client';
import { derivedRelations } from './derived-relations';
import { Evaluation } from './engine/evaluation';
import { Explainer, type ExpandNode, type ExplainNode } from './engine/explain';
import type { DerivedResolver } from './engine/memory-source';
import { AuthzEvaluationError, allowedByModel } from './engine/model-walk';
import type { Subject } from './engine/tuples';
import {
  WILDCARD,
  subjectRefLabel,
  type AuthzModel,
  type Definition,
} from './model/model.types';
import { grantPermissionFor, parseModel } from './model/parse-model';
import { NKEDGE_MODEL, PLATFORM_ID } from './nkedge-model';
import { PrismaTupleSource } from './prisma-tuple-source';

type Db = PrismaService | Prisma.TransactionClient;

export interface RelationshipInput {
  objectType: string;
  objectId: string;
  relation: string;
  subjectType: string;
  subjectId: string;
  subjectRelation?: string;
  expiresAt?: Date | null;
}

export interface RelationshipView {
  id: string;
  objectType: string;
  objectId: string;
  relation: string;
  subjectType: string;
  subjectId: string;
  subjectRelation: string;
  expiresAt: Date | null;
  createdById: string | null;
  createdAt: Date;
}

export interface ModelView {
  platformId: string;
  definitions: {
    name: string;
    relations: {
      name: string;
      subjects: string[];
      derived: boolean;
      grantedBy: string | null;
    }[];
    permissions: string[];
  }[];
}

export interface RelationshipFilter {
  objectType?: string;
  objectId?: string;
  relation?: string;
  subjectType?: string;
  subjectId?: string;
  includeExpired?: boolean;
}

const MAX_LIST = 1000;

@Injectable()
export class AuthzService implements OnModuleInit {
  private readonly logger = new Logger(AuthzService.name);
  readonly model: AuthzModel = parseModel(NKEDGE_MODEL);
  private readonly derived: Map<string, DerivedResolver>;

  constructor(private readonly prisma: PrismaService) {
    this.derived = derivedRelations(prisma);
  }

  onModuleInit(): void {
    for (const definition of this.model.definitions.values()) {
      for (const relation of definition.relations.values()) {
        const key = `${definition.name}#${relation.name}`;
        if (relation.derived && !this.derived.has(key)) {
          throw new Error(`derived relation ${key} has no resolver`);
        }
        if (!relation.derived && this.derived.has(key)) {
          throw new Error(`relation ${key} has a resolver but is not derived`);
        }
      }
    }
    for (const key of this.derived.keys()) {
      const [type, relation] = key.split('#');
      if (
        !this.model.definitions.get(type ?? '')?.relations.has(relation ?? '')
      ) {
        throw new Error(`resolver ${key} matches no relation`);
      }
    }
  }

  private source(): PrismaTupleSource {
    return new PrismaTupleSource(this.prisma, this.derived);
  }

  definition(type: string): Definition {
    const definition = this.model.definitions.get(type);
    if (!definition) throw badRequest('unknown_object_type', type);
    return definition;
  }

  hasPermission(type: string, permission: string): boolean {
    const definition = this.model.definitions.get(type);
    return Boolean(
      definition &&
      (definition.permissions.has(permission) ||
        definition.relations.has(permission)),
    );
  }

  async check(
    principal: Principal,
    type: string,
    id: string,
    permission: string,
  ): Promise<boolean> {
    const allowed = await this.filter(principal, type, [id], permission);
    return allowed.has(id);
  }

  async filter(
    principal: Principal,
    type: string,
    ids: string[],
    permission: string,
  ): Promise<Set<string>> {
    if (principal.type === 'dev') return new Set(ids);
    if (!scopeAllows(principal.scopes, type, permission)) return new Set();
    const subject = subjectOf(principal);
    if (!subject || ids.length === 0) return new Set();
    return this.subjectFilter(subject, type, ids, permission);
  }

  async subjectFilter(
    subject: Subject,
    type: string,
    ids: string[],
    permission: string,
  ): Promise<Set<string>> {
    try {
      return await new Evaluation(this.model, this.source(), subject).allowed(
        type,
        ids,
        permission,
      );
    } catch (error) {
      if (
        error instanceof AuthzEvaluationError &&
        error.code === 'depth_exceeded'
      ) {
        this.logger.warn(error.message);
        return new Set();
      }
      throw error;
    }
  }

  async require(
    principal: Principal,
    type: string,
    id: string,
    permission: string,
  ): Promise<void> {
    if (!(await this.check(principal, type, id, permission))) {
      throw forbidden('forbidden', `${type}#${permission}`);
    }
  }

  async capabilities(principal: Principal): Promise<string[]> {
    const permissions = [...this.definition('platform').permissions.keys()];
    if (principal.type === 'dev') return permissions;
    const subject = subjectOf(principal);
    if (!subject) return [];
    const evaluation = new Evaluation(this.model, this.source(), subject);
    const allowed: string[] = [];
    for (const permission of permissions) {
      if (!scopeAllows(principal.scopes, 'platform', permission)) continue;
      try {
        if (
          (await evaluation.allowed('platform', [PLATFORM_ID], permission))
            .size > 0
        ) {
          allowed.push(permission);
        }
      } catch (error) {
        if (!(error instanceof AuthzEvaluationError)) throw error;
        this.logger.warn(error.message);
      }
    }
    return allowed;
  }

  explain(
    subject: Subject,
    type: string,
    id: string,
    permission: string,
  ): Promise<ExplainNode> {
    return new Explainer(this.model, this.source()).explain(
      subject,
      type,
      id,
      permission,
    );
  }

  expand(type: string, id: string, permission: string): Promise<ExpandNode> {
    return new Explainer(this.model, this.source()).expand(
      type,
      id,
      permission,
    );
  }

  modelView(): ModelView {
    return {
      platformId: PLATFORM_ID,
      definitions: [...this.model.definitions.values()].map((definition) => ({
        name: definition.name,
        relations: [...definition.relations.values()].map((relation) => ({
          name: relation.name,
          subjects: relation.subjects.map(subjectRefLabel),
          derived: relation.derived,
          grantedBy: relation.derived
            ? null
            : grantPermissionFor(definition, relation.name),
        })),
        permissions: [...definition.permissions.keys()],
      })),
    };
  }

  validate(input: RelationshipInput): Required<RelationshipInput> {
    const definition = this.definition(input.objectType);
    const relation = definition.relations.get(input.relation);
    if (!relation)
      throw badRequest(
        'unknown_relation',
        `${input.objectType}#${input.relation}`,
      );
    if (relation.derived)
      throw badRequest(
        'derived_relation',
        `${input.objectType}#${input.relation}`,
      );
    if (!input.objectId || input.objectId === WILDCARD)
      throw badRequest('invalid_object_id');
    if (!input.subjectId) throw badRequest('invalid_subject_id');
    if (input.subjectId === WILDCARD && input.subjectRelation) {
      throw badRequest('invalid_subject', 'a wildcard cannot carry a relation');
    }
    if (input.expiresAt && input.expiresAt.getTime() <= Date.now()) {
      throw badRequest('expiry_in_past');
    }
    const full: Required<RelationshipInput> = {
      objectType: input.objectType,
      objectId: input.objectId,
      relation: input.relation,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      subjectRelation: input.subjectRelation ?? '',
      expiresAt: input.expiresAt ?? null,
    };
    if (!allowedByModel(relation, { ...full })) {
      throw badRequest(
        'subject_not_allowed',
        `${input.objectType}#${input.relation} accepts ${relation.subjects.map(subjectRefLabel).join(', ')}`,
      );
    }
    if (
      full.objectType === full.subjectType &&
      full.objectId === full.subjectId &&
      full.subjectRelation === full.relation
    ) {
      throw badRequest('self_reference');
    }
    return full;
  }

  async canGrant(
    principal: Principal,
    input: RelationshipInput,
  ): Promise<boolean> {
    const definition = this.definition(input.objectType);
    return this.check(
      principal,
      input.objectType,
      input.objectId,
      grantPermissionFor(definition, input.relation),
    );
  }

  async assertCanGrant(
    principal: Principal,
    input: RelationshipInput,
  ): Promise<void> {
    if (!(await this.canGrant(principal, input))) {
      throw forbidden(
        'grant_forbidden',
        `${input.objectType}#${input.relation}`,
      );
    }
  }

  async write(
    input: RelationshipInput,
    createdById: string | null,
    db: Db = this.prisma,
  ): Promise<RelationshipView> {
    const full = this.validate(input);
    const key = {
      objectType: full.objectType,
      objectId: full.objectId,
      relation: full.relation,
      subjectType: full.subjectType,
      subjectId: full.subjectId,
      subjectRelation: full.subjectRelation,
    };
    return db.relationship.upsert({
      where: {
        objectType_objectId_relation_subjectType_subjectId_subjectRelation: key,
      },
      create: { ...key, expiresAt: full.expiresAt, createdById },
      update: { expiresAt: full.expiresAt },
    });
  }

  async remove(
    input: RelationshipInput,
    db: Db = this.prisma,
  ): Promise<boolean> {
    const full = this.validate({ ...input, expiresAt: null });
    if (full.objectType === 'platform' && full.relation === 'owner') {
      await this.assertOwnersRemain(
        full.subjectType === 'user' ? full.subjectId : null,
        db,
      );
    }
    const result = await db.relationship.deleteMany({
      where: {
        objectType: full.objectType,
        objectId: full.objectId,
        relation: full.relation,
        subjectType: full.subjectType,
        subjectId: full.subjectId,
        subjectRelation: full.subjectRelation,
      },
    });
    return result.count > 0;
  }

  async list(
    filter: RelationshipFilter,
    db: Db = this.prisma,
  ): Promise<RelationshipView[]> {
    return db.relationship.findMany({
      where: {
        objectType: filter.objectType,
        objectId: filter.objectId,
        relation: filter.relation,
        subjectType: filter.subjectType,
        subjectId: filter.subjectId,
        ...(filter.includeExpired
          ? {}
          : { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }),
      },
      orderBy: [
        { objectType: 'asc' },
        { objectId: 'asc' },
        { relation: 'asc' },
        { createdAt: 'asc' },
      ],
      take: MAX_LIST,
    });
  }

  async forgetObject(
    type: string,
    id: string,
    db: Db = this.prisma,
  ): Promise<void> {
    await db.relationship.deleteMany({
      where: {
        OR: [
          { objectType: type, objectId: id },
          { subjectType: type, subjectId: id },
        ],
      },
    });
  }

  async owners(db: Db = this.prisma): Promise<string[]> {
    const rows = await db.relationship.findMany({
      where: {
        objectType: 'platform',
        objectId: PLATFORM_ID,
        relation: 'owner',
        subjectType: 'user',
        subjectRelation: '',
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { subjectId: true },
    });
    const ids = rows
      .map((row) => row.subjectId)
      .filter((id) => id !== WILDCARD);
    if (ids.length === 0) return [];
    const active = await db.user.findMany({
      where: { id: { in: ids }, status: 'active' },
      select: { id: true },
    });
    return active.map((row) => row.id);
  }

  async assertOwnersRemain(
    leavingUserId: string | null,
    db: Db = this.prisma,
  ): Promise<void> {
    if (!leavingUserId) return;
    const owners = await this.owners(db);
    if (owners.includes(leavingUserId) && owners.length <= 1) {
      throw conflict(
        'last_owner',
        'the platform must keep at least one active owner',
      );
    }
  }
}
