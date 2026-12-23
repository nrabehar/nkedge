import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { conflict, notFound } from '@common/errors/api.errors';
import { AuthSettingsService } from '@core/auth/auth-settings.service';
import type { Principal, UserPrincipal } from '@core/auth/principal';
import { hashToken, newToken } from '@core/auth/tokens';
import { AuthzService } from '@core/authz/authz.service';
import { PrismaService } from '@core/database/prisma.service';
import { ConfigService } from '$config/config.service';
import type { Invitation, Prisma } from '$prisma/client';
import { maskEmail } from './claims';

const DAY = 86_400_000;

const grantSchema = z.strictObject({
  objectType: z.string().trim().min(1).max(60),
  objectId: z.string().trim().min(1).max(200),
  relation: z.string().trim().min(1).max(60),
});
export type InvitationGrant = z.infer<typeof grantSchema>;

export const invitationInputSchema = z.strictObject({
  email: z.email().trim().toLowerCase().nullable().default(null),
  note: z.string().trim().max(300).default(''),
  grants: z.array(grantSchema).max(50).default([]),
  expiresInDays: z.number().int().min(1).max(90).optional(),
  maxUses: z.number().int().min(1).max(1000).default(1),
});
export type InvitationInput = z.infer<typeof invitationInputSchema>;

export interface InvitationView {
  id: string;
  email: string | null;
  note: string;
  grants: InvitationGrant[];
  createdById: string | null;
  maxUses: number;
  uses: number;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
  status: 'active' | 'expired' | 'revoked' | 'used';
}

export interface InvitationPreview {
  valid: boolean;
  reason?: 'not_found' | 'expired' | 'revoked' | 'used';
  email?: string | null;
  note?: string;
  grants?: InvitationGrant[];
  expiresAt?: Date;
}

const grantsOf = (value: Prisma.JsonValue): InvitationGrant[] => {
  const parsed = z.array(grantSchema).safeParse(value);
  return parsed.success ? parsed.data : [];
};

const statusOf = (
  row: Invitation,
  now = Date.now(),
): InvitationView['status'] => {
  if (row.revokedAt) return 'revoked';
  if (row.uses >= row.maxUses) return 'used';
  if (row.expiresAt.getTime() <= now) return 'expired';
  return 'active';
};

const creatorPrincipal = (id: string): UserPrincipal => ({
  type: 'user',
  id,
  via: 'browser',
  sessionId: null,
  tokenId: null,
  clientId: null,
  authTime: null,
  methods: [],
  scopes: null,
});

@Injectable()
export class InvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
    private readonly settings: AuthSettingsService,
    private readonly config: ConfigService,
  ) {}

  link(code: string): string {
    return `${this.config.auth.publicOrigin}/invite/${code}`;
  }

  view(row: Invitation): InvitationView {
    return {
      id: row.id,
      email: row.email,
      note: row.note,
      grants: grantsOf(row.grants),
      createdById: row.createdById,
      maxUses: row.maxUses,
      uses: row.uses,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      createdAt: row.createdAt,
      status: statusOf(row),
    };
  }

  private validateGrant(grant: InvitationGrant): void {
    this.authz.validate({
      ...grant,
      subjectType: 'user',
      subjectId: 'invitee',
    });
  }

  async create(
    principal: Principal,
    input: InvitationInput,
  ): Promise<{ code: string; link: string; invitation: InvitationView }> {
    for (const grant of input.grants) {
      this.validateGrant(grant);
      await this.authz.assertCanGrant(principal, {
        ...grant,
        subjectType: 'user',
        subjectId: 'invitee',
      });
    }
    const settings = await this.settings.get();
    const code = newToken('invitation');
    const row = await this.prisma.invitation.create({
      data: {
        codeHash: hashToken(code),
        email: input.email,
        note: input.note,
        grants: input.grants,
        maxUses: input.maxUses,
        createdById: principal.type === 'dev' ? null : principal.id,
        expiresAt: new Date(
          Date.now() + (input.expiresInDays ?? settings.invitationDays) * DAY,
        ),
      },
    });
    return { code, link: this.link(code), invitation: this.view(row) };
  }

  async list(): Promise<InvitationView[]> {
    const rows = await this.prisma.invitation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    return rows.map((row) => this.view(row));
  }

  async revoke(id: string): Promise<void> {
    const result = await this.prisma.invitation.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) throw notFound('invitation_not_found');
  }

  async find(code: string): Promise<Invitation | null> {
    if (!code.startsWith('nki_')) return null;
    return this.prisma.invitation.findUnique({
      where: { codeHash: hashToken(code) },
    });
  }

  async preview(code: string): Promise<InvitationPreview> {
    const row = await this.find(code);
    if (!row) return { valid: false, reason: 'not_found' };
    const status = statusOf(row);
    if (status !== 'active') return { valid: false, reason: status };
    return {
      valid: true,
      email: row.email ? maskEmail(row.email) : null,
      note: row.note,
      grants: grantsOf(row.grants),
      expiresAt: row.expiresAt,
    };
  }

  async usable(
    code: string,
    email: { address: string | null; verified: boolean },
  ): Promise<Invitation> {
    const row = await this.find(code);
    if (!row) throw notFound('invitation_not_found');
    const status = statusOf(row);
    if (status !== 'active') throw conflict(`invitation_${status}`);
    if (row.email && (!email.verified || email.address !== row.email)) {
      throw conflict(
        'invitation_email_mismatch',
        'this invitation is for another email address',
      );
    }
    return row;
  }

  async consume(
    invitation: Invitation,
    userId: string,
    tx: Prisma.TransactionClient,
  ): Promise<InvitationGrant[]> {
    const already = await tx.invitationUse.findUnique({
      where: { invitationId_userId: { invitationId: invitation.id, userId } },
    });
    if (already) throw conflict('invitation_already_used');
    const claimed = await tx.invitation.updateMany({
      where: {
        id: invitation.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        uses: { lt: invitation.maxUses },
      },
      data: { uses: { increment: 1 } },
    });
    if (claimed.count !== 1) throw conflict('invitation_used');
    await tx.invitationUse.create({
      data: { invitationId: invitation.id, userId },
    });
    const grants = grantsOf(invitation.grants);
    for (const grant of grants) {
      const input = { ...grant, subjectType: 'user', subjectId: userId };
      if (
        invitation.createdById &&
        !(await this.authz.canGrant(
          creatorPrincipal(invitation.createdById),
          input,
        ))
      ) {
        throw conflict(
          'invitation_no_longer_valid',
          'the person who invited you can no longer grant this access',
        );
      }
      await this.authz.write(input, invitation.createdById, tx);
    }
    return grants;
  }
}
