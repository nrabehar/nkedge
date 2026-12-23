import { Injectable } from '@nestjs/common';
import type { Request } from 'express';

import { notFound } from '@common/errors/api.errors';
import { AuditService } from '@core/auth/audit.service';
import type { Principal } from '@core/auth/principal';
import {
  AuthzService,
  type RelationshipFilter,
  type RelationshipInput,
  type RelationshipView,
} from '@core/authz/authz.service';
import { LabelsService } from './labels.service';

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
    const rows = await this.authz.list(filter);
    const names = await this.labels.labels(
      rows.flatMap((row) => [
        { type: row.objectType, id: row.objectId },
        { type: row.subjectType, id: row.subjectId },
      ]),
    );
    const grantable = new Map<string, boolean>();
    const result: LabelledRelationship[] = [];
    for (const row of rows) {
      const grantKey = `${row.objectType}:${row.objectId}#${row.relation}`;
      if (!grantable.has(grantKey)) {
        grantable.set(grantKey, await this.authz.canGrant(principal, row));
      }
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
