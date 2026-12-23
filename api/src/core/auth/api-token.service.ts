import { Injectable } from '@nestjs/common';
import type { Request } from 'express';

import { badRequest, notFound } from '@common/errors/api.errors';
import { AuthzService } from '@core/authz/authz.service';
import { PrismaService } from '@core/database/prisma.service';
import type { ServicePrincipal, UserPrincipal } from './principal';
import { clientInfo } from './request-context';
import { hashToken, newToken, tokenPreview } from './tokens';

const TOUCH_EVERY_MS = 60_000;
const SCOPE = /^(\*|[a-z_]+:(\*|[a-z_]+))$/;

export type TokenOwner = { userId: string } | { serviceAccountId: string };

export interface ApiTokenView {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  expiresAt: Date | null;
  lastUsedAt: Date | null;
  lastUsedIp: string | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface CreatedApiToken {
  token: string;
  view: ApiTokenView;
}

const viewSelect = {
  id: true,
  name: true,
  prefix: true,
  scopes: true,
  expiresAt: true,
  lastUsedAt: true,
  lastUsedIp: true,
  revokedAt: true,
  createdAt: true,
} as const;

@Injectable()
export class ApiTokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
  ) {}

  validateScopes(scopes: string[]): string[] {
    const unique = [...new Set(scopes)];
    if (unique.length === 0) throw badRequest('scopes_required');
    for (const scope of unique) {
      if (!SCOPE.test(scope)) throw badRequest('invalid_scope', scope);
      if (scope === '*') continue;
      const [type = '', permission = ''] = scope.split(':');
      if (!this.authz.model.definitions.has(type))
        throw badRequest('invalid_scope', scope);
      if (permission !== '*' && !this.authz.hasPermission(type, permission)) {
        throw badRequest('invalid_scope', scope);
      }
    }
    return unique;
  }

  async create(
    owner: TokenOwner,
    input: { name: string; scopes: string[]; expiresAt: Date | null },
    createdById: string | null,
  ): Promise<CreatedApiToken> {
    if (input.expiresAt && input.expiresAt.getTime() <= Date.now()) {
      throw badRequest('expiry_in_past');
    }
    const token = newToken('api');
    const view = await this.prisma.apiToken.create({
      data: {
        ...owner,
        name: input.name,
        prefix: tokenPreview(token),
        secretHash: hashToken(token),
        scopes: this.validateScopes(input.scopes),
        expiresAt: input.expiresAt,
        createdById,
      },
      select: viewSelect,
    });
    return { token, view };
  }

  list(owner: TokenOwner): Promise<ApiTokenView[]> {
    return this.prisma.apiToken.findMany({
      where: owner,
      orderBy: { createdAt: 'desc' },
      select: viewSelect,
    });
  }

  async revoke(owner: TokenOwner, id: string): Promise<void> {
    const result = await this.prisma.apiToken.updateMany({
      where: { ...owner, id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) throw notFound('token_not_found');
  }

  async resolve(
    token: string,
    request: Request,
  ): Promise<UserPrincipal | ServicePrincipal | null> {
    const row = await this.prisma.apiToken.findUnique({
      where: { secretHash: hashToken(token) },
      include: {
        user: { select: { status: true } },
        serviceAccount: { select: { disabledAt: true } },
      },
    });
    const now = Date.now();
    if (
      !row ||
      row.revokedAt ||
      (row.expiresAt && row.expiresAt.getTime() <= now)
    ) {
      return null;
    }
    if (row.userId && row.user?.status !== 'active') return null;
    if (
      row.serviceAccountId &&
      (!row.serviceAccount || row.serviceAccount.disabledAt)
    ) {
      return null;
    }
    if (!row.lastUsedAt || now - row.lastUsedAt.getTime() > TOUCH_EVERY_MS) {
      await this.prisma.apiToken.update({
        where: { id: row.id },
        data: { lastUsedAt: new Date(now), lastUsedIp: clientInfo(request).ip },
      });
    }
    const scopes = row.scopes.includes('*') ? null : row.scopes;
    if (row.serviceAccountId) {
      return {
        type: 'service_account',
        id: row.serviceAccountId,
        via: 'api_token',
        tokenId: row.id,
        scopes,
      };
    }
    if (!row.userId) return null;
    return {
      type: 'user',
      id: row.userId,
      via: 'api_token',
      sessionId: null,
      tokenId: row.id,
      clientId: null,
      authTime: null,
      methods: ['api_token'],
      scopes,
    };
  }
}
