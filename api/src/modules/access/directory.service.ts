import { Injectable } from '@nestjs/common';

import { badRequest, conflict, notFound } from '@common/errors/api.errors';
import { SessionService } from '@core/auth/session.service';
import type { Principal } from '@core/auth/principal';
import { AuthzService } from '@core/authz/authz.service';
import { PrismaService } from '@core/database/prisma.service';
import { Prisma } from '$prisma/client';
import { UsersService } from '#/auth/users.service';
import type {
  GroupBody,
  GroupPatch,
  ServiceAccountBody,
  ServiceAccountPatch,
  UserQuery,
} from './access.schemas';

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

const MAX_USERS = 500;

@Injectable()
export class DirectoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
    private readonly sessions: SessionService,
    private readonly users: UsersService,
  ) {}

  async listUsers(query: UserQuery) {
    const rows = await this.prisma.user.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
        ...(query.q
          ? {
              OR: [
                { displayName: { contains: query.q, mode: 'insensitive' } },
                { email: { contains: query.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: MAX_USERS,
      include: {
        _count: {
          select: { identities: true, passkeys: true, deviceKeys: true },
        },
      },
    });
    const owners = new Set(await this.authz.owners());
    return rows.map((row) => ({
      id: row.id,
      displayName: row.displayName,
      email: row.email,
      emailVerified: row.emailVerified,
      avatarUrl: row.avatarUrl,
      status: row.status,
      owner: owners.has(row.id),
      createdAt: row.createdAt,
      lastSignInAt: row.lastSignInAt,
      counts: {
        identities: row._count.identities,
        passkeys: row._count.passkeys,
        devices: row._count.deviceKeys,
      },
    }));
  }

  async userDetail(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        identities: {
          include: { provider: { select: { slug: true, name: true } } },
        },
        passkeys: {
          select: {
            id: true,
            name: true,
            deviceType: true,
            backedUp: true,
            createdAt: true,
            lastUsedAt: true,
          },
        },
        deviceKeys: {
          select: { id: true, name: true, createdAt: true, lastUsedAt: true },
        },
        sessions: {
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
          select: {
            id: true,
            kind: true,
            ip: true,
            userAgent: true,
            authMethods: true,
            createdAt: true,
            lastSeenAt: true,
          },
          orderBy: { lastSeenAt: 'desc' },
        },
        apiTokens: {
          select: {
            id: true,
            name: true,
            prefix: true,
            scopes: true,
            expiresAt: true,
            lastUsedAt: true,
            revokedAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!user) throw notFound('user_not_found');
    const [relationships, permissions] = await Promise.all([
      this.authz.list({ subjectType: 'user', subjectId: id }),
      this.authz.capabilities({
        type: 'user',
        id,
        via: 'browser',
        sessionId: null,
        tokenId: null,
        clientId: null,
        authTime: null,
        methods: [],
        scopes: null,
      }),
    ]);
    return {
      id: user.id,
      displayName: user.displayName,
      email: user.email,
      emailVerified: user.emailVerified,
      avatarUrl: user.avatarUrl,
      status: user.status,
      suspendedAt: user.suspendedAt,
      suspendedReason: user.suspendedReason,
      createdAt: user.createdAt,
      lastSignInAt: user.lastSignInAt,
      identities: user.identities.map((item) => ({
        id: item.id,
        provider: item.provider,
        email: item.email,
        emailVerified: item.emailVerified,
        createdAt: item.createdAt,
        lastUsedAt: item.lastUsedAt,
      })),
      passkeys: user.passkeys,
      devices: user.deviceKeys,
      sessions: user.sessions,
      tokens: user.apiTokens,
      relationships,
      permissions,
    };
  }

  async suspend(id: string, reason: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.authz.assertOwnersRemain(id, tx);
      const result = await tx.user.updateMany({
        where: { id, status: 'active' },
        data: {
          status: 'suspended',
          suspendedAt: new Date(),
          suspendedReason: reason || null,
        },
      });
      if (result.count === 0) throw conflict('user_not_active');
    });
    await this.sessions.revokeAll(id, 'suspended');
  }

  async reactivate(id: string): Promise<void> {
    const result = await this.prisma.user.updateMany({
      where: { id, status: 'suspended' },
      data: { status: 'active', suspendedAt: null, suspendedReason: null },
    });
    if (result.count === 0) throw conflict('user_not_suspended');
  }

  async signOut(id: string): Promise<number> {
    await this.users.active(id).catch(() => undefined);
    return this.sessions.revokeAll(id, 'revoked_by_admin');
  }

  async revokeUserToken(userId: string, tokenId: string): Promise<void> {
    const result = await this.prisma.apiToken.updateMany({
      where: { id: tokenId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) throw notFound('token_not_found');
  }

  async removeUser(id: string): Promise<void> {
    const found = await this.prisma.user.count({ where: { id } });
    if (found === 0) throw notFound('user_not_found');
    await this.users.remove(id);
  }

  async groups(principal: Principal) {
    const rows = await this.prisma.group.findMany({ orderBy: { name: 'asc' } });
    const visible = await this.authz.filter(
      principal,
      'group',
      rows.map((row) => row.id),
      'view',
    );
    const members = await this.prisma.relationship.groupBy({
      by: ['objectId'],
      where: {
        objectType: 'group',
        relation: 'member',
        objectId: { in: [...visible] },
      },
      _count: { objectId: true },
    });
    const counts = new Map(
      members.map((row) => [row.objectId, row._count.objectId]),
    );
    return rows
      .filter((row) => visible.has(row.id))
      .map((row) => ({ ...row, members: counts.get(row.id) ?? 0 }));
  }

  async createGroup(input: GroupBody) {
    try {
      return await this.prisma.group.create({ data: input });
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('group_name_taken');
      throw error;
    }
  }

  async updateGroup(id: string, patch: GroupPatch) {
    try {
      return await this.prisma.group.update({ where: { id }, data: patch });
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('group_name_taken');
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw notFound('group_not_found');
      }
      throw error;
    }
  }

  async removeGroup(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.group.deleteMany({ where: { id } });
      if (result.count === 0) throw notFound('group_not_found');
      await this.authz.forgetObject('group', id, tx);
    });
  }

  async serviceAccounts(principal: Principal) {
    const rows = await this.prisma.serviceAccount.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { apiTokens: { where: { revokedAt: null } } } },
      },
    });
    const visible = await this.authz.filter(
      principal,
      'service_account',
      rows.map((row) => row.id),
      'view',
    );
    return rows
      .filter((row) => visible.has(row.id))
      .map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        disabled: row.disabledAt !== null,
        createdById: row.createdById,
        createdAt: row.createdAt,
        activeTokens: row._count.apiTokens,
      }));
  }

  async createServiceAccount(principal: Principal, input: ServiceAccountBody) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.serviceAccount.create({
          data: {
            ...input,
            createdById: principal.type === 'user' ? principal.id : null,
          },
        });
        if (principal.type === 'user') {
          await this.authz.write(
            {
              objectType: 'service_account',
              objectId: row.id,
              relation: 'owner',
              subjectType: 'user',
              subjectId: principal.id,
            },
            principal.id,
            tx,
          );
        }
        return row;
      });
    } catch (error) {
      if (isUniqueViolation(error))
        throw conflict('service_account_name_taken');
      throw error;
    }
  }

  async updateServiceAccount(id: string, patch: ServiceAccountPatch) {
    const found = await this.prisma.serviceAccount.findUnique({
      where: { id },
    });
    if (!found) throw notFound('service_account_not_found');
    const { disabled, ...rest } = patch;
    if (rest.name !== undefined && !rest.name)
      throw badRequest('name_required');
    try {
      return await this.prisma.serviceAccount.update({
        where: { id },
        data: {
          ...rest,
          ...(disabled === undefined
            ? {}
            : {
                disabledAt: disabled ? (found.disabledAt ?? new Date()) : null,
              }),
        },
      });
    } catch (error) {
      if (isUniqueViolation(error))
        throw conflict('service_account_name_taken');
      throw error;
    }
  }

  async removeServiceAccount(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.serviceAccount.deleteMany({ where: { id } });
      if (result.count === 0) throw notFound('service_account_not_found');
      await this.authz.forgetObject('service_account', id, tx);
    });
  }

  async serviceAccountExists(id: string): Promise<void> {
    const found = await this.prisma.serviceAccount.count({ where: { id } });
    if (found === 0) throw notFound('service_account_not_found');
  }
}
