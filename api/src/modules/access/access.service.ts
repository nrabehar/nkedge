import { Injectable } from '@nestjs/common';
import type { Request } from 'express';

import { notFound } from '@common/errors/api.errors';
import { AuditService } from '@core/auth/audit.service';
import { subjectOf, type Principal } from '@core/auth/principal';
import {
  AuthzService,
  type RelationshipFilter,
  type RelationshipInput,
  type RelationshipView,
} from '@core/authz/authz.service';
import { PLATFORM_ID } from '@core/authz/nkedge-model';
import { LabelsService, type Labelled } from './labels.service';

export interface LabelledRelationship extends RelationshipView {
  objectLabel: string | null;
  subjectLabel: string | null;
  canRevoke: boolean;
}

@Injectable()
export class AccessService {
  constructor(
    private readonly authz: AuthzService,
    private readonly labels: LabelsService,
    private readonly audit: AuditService,
  ) {}

  async list(
    principal: Principal,
    filter: RelationshipFilter,
  ): Promise<LabelledRelationship[]> {
    const all = await this.authz.list(filter);
    const auditor = await this.authz.check(
      principal,
      'platform',
      PLATFORM_ID,
      'view_audit',
    );
    const self = subjectOf(principal);
    const grantable = new Map<string, boolean>();
    const rows: RelationshipView[] = [];
    for (const row of all) {
      const grantKey = `${row.objectType}:${row.objectId}#${row.relation}`;
      if (!grantable.has(grantKey)) {
        grantable.set(grantKey, await this.authz.canGrant(principal, row));
      }
      const own =
        self !== null &&
        row.subjectType === self.type &&
        row.subjectId === self.id;
      if (auditor || own || grantable.get(grantKey)) rows.push(row);
    }
    const names = await this.labels.labels(
      rows.flatMap((row) => [
        { type: row.objectType, id: row.objectId },
        { type: row.subjectType, id: row.subjectId },
      ]),
    );
    const result: LabelledRelationship[] = [];
    for (const row of rows) {
      const grantKey = `${row.objectType}:${row.objectId}#${row.relation}`;
      result.push({
        ...row,
        objectLabel: names.get(`${row.objectType}:${row.objectId}`) ?? null,
        subjectLabel: names.get(`${row.subjectType}:${row.subjectId}`) ?? null,
        canRevoke: grantable.get(grantKey) ?? false,
      });
    }
    return result;
  }

  async grant(
    principal: Principal,
    input: RelationshipInput,
    request: Request,
  ): Promise<RelationshipView> {
    const full = this.authz.validate(input);
    await this.authz.assertCanGrant(principal, full);
    const row = await this.authz.write(
      full,
      principal.type === 'dev' ? null : principal.id,
    );
    await this.audit.record({
      action: 'access.granted',
      principal,
      target: { type: full.objectType, id: full.objectId },
      request,
      details: {
        relation: full.relation,
        subject: `${full.subjectType}:${full.subjectId}${full.subjectRelation ? `#${full.subjectRelation}` : ''}`,
        expiresAt: full.expiresAt,
      },
    });
    return row;
  }

  async revoke(
    principal: Principal,
    input: RelationshipInput,
    request: Request,
  ): Promise<void> {
    const full = this.authz.validate({ ...input, expiresAt: null });
    await this.authz.assertCanGrant(principal, full);
    const removed = await this.authz.remove(full);
    if (!removed) throw notFound('relationship_not_found');
    await this.audit.record({
      action: 'access.revoked',
      principal,
      target: { type: full.objectType, id: full.objectId },
      request,
      details: {
        relation: full.relation,
        subject: `${full.subjectType}:${full.subjectId}${full.subjectRelation ? `#${full.subjectRelation}` : ''}`,
      },
    });
  }

  async objects(
    principal: Principal,
    type: string,
    query: string,
  ): Promise<Labelled[]> {
    this.authz.definition(type);
    const rows = await this.labels.search(type, query);
    const permission = ['find', 'view'].find((name) =>
      this.authz.hasPermission(type, name),
    );
    if (!permission) return rows;
    const ids = rows.map((row) => row.id);
    const allowed = await this.authz.filter(principal, type, ids, permission);
    if (type !== 'user') return rows.filter((row) => allowed.has(row.id));
    const detailed = await this.authz.filter(principal, type, ids, 'view');
    const names = await this.labels.names(
      rows.filter((row) => allowed.has(row.id) && !detailed.has(row.id)),
    );
    return rows
      .filter((row) => allowed.has(row.id))
      .map((row) => ({ id: row.id, label: names.get(row.id) ?? row.label }));
  }

  async can(
    principal: Principal,
    checks: { objectType: string; objectId: string; permission: string }[],
  ) {
    const results: boolean[] = [];
    for (const check of checks) {
      this.authz.definition(check.objectType);
      results.push(
        this.authz.hasPermission(check.objectType, check.permission) &&
          (await this.authz.check(
            principal,
            check.objectType,
            check.objectId,
            check.permission,
          )),
      );
    }
    return results;
  }
}
