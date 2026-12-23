import { Injectable } from '@nestjs/common';

import { forbidden, notFound } from '@common/errors/api.errors';
import type { Principal, UserPrincipal } from '@core/auth/principal';
import { AuthzService } from '@core/authz/authz.service';
import { PrismaService } from '@core/database/prisma.service';
import { UsersService } from '#/auth/users.service';

const ACTIVITY_LIMIT = 100;
const EXPORT_ACTIVITY_LIMIT = 5000;

export const accountOwner = (principal: Principal): UserPrincipal => {
  if (principal.type !== 'user') {
    throw forbidden('account_required', 'this action needs a signed-in person');
  }
  return principal;
};

export interface SessionListItem {
  id: string;
  kind: 'browser' | 'native';
  current: boolean;
  client: string | null;
  device: string | null;
  ip: string | null;
  userAgent: string | null;
  authMethods: string[];
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}

@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
    private readonly users: UsersService,
  ) {}

  async profile(userId: string) {
    const user = await this.users.active(userId);
    const [identities, passkeys, devices] = await Promise.all([
      this.prisma.identity.count({ where: { userId } }),
      this.prisma.passkey.count({ where: { userId } }),
      this.prisma.deviceKey.count({ where: { userId } }),
    ]);
    return {
      id: user.id,
      displayName: user.displayName,
      email: user.email,
      emailVerified: user.emailVerified,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
      lastSignInAt: user.lastSignInAt,
      counts: { identities, passkeys, devices },
    };
  }

  async rename(userId: string, displayName: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { displayName },
    });
    return this.profile(userId);
  }

  async identities(userId: string) {
    const rows = await this.prisma.identity.findMany({
      where: { userId },
      include: { provider: { select: { slug: true, name: true, icon: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => ({
      id: row.id,
      provider: row.provider,
      email: row.email,
      emailVerified: row.emailVerified,
      displayName: row.displayName,
      createdAt: row.createdAt,
      lastUsedAt: row.lastUsedAt,
    }));
  }

  async unlinkIdentity(userId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.identity.deleteMany({ where: { id, userId } });
      if (result.count === 0) throw notFound('identity_not_found');
      await this.users.assertKeepsAMethod(userId, tx);
    });
  }

  async passkeys(userId: string) {
    return this.prisma.passkey.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        deviceType: true,
        backedUp: true,
        transports: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });
  }

  async renamePasskey(userId: string, id: string, name: string) {
    const result = await this.prisma.passkey.updateMany({
      where: { id, userId },
      data: { name },
    });
    if (result.count === 0) throw notFound('passkey_not_found');
  }

  async removePasskey(userId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.passkey.deleteMany({ where: { id, userId } });
      if (result.count === 0) throw notFound('passkey_not_found');
      await this.users.assertKeepsAMethod(userId, tx);
    });
  }

  async sessions(principal: UserPrincipal): Promise<SessionListItem[]> {
    const rows = await this.prisma.session.findMany({
      where: {
        userId: principal.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: {
        client: { select: { name: true } },
        deviceKey: { select: { name: true } },
      },
      orderBy: { lastSeenAt: 'desc' },
    });
    return rows
      .filter((row) => row.idleExpiresAt.getTime() > Date.now())
      .map((row) => ({
        id: row.id,
        kind: row.kind,
        current: row.id === principal.sessionId,
        client: row.client?.name ?? null,
        device: row.deviceKey?.name ?? null,
        ip: row.ip,
        userAgent: row.userAgent,
        authMethods: row.authMethods,
        createdAt: row.createdAt,
        lastSeenAt: row.lastSeenAt,
        expiresAt: row.expiresAt,
      }));
  }

  async ownsSession(userId: string, id: string): Promise<void> {
    const found = await this.prisma.session.count({ where: { id, userId } });
    if (found === 0) throw notFound('session_not_found');
  }

  async access(principal: UserPrincipal) {
    const [relationships, permissions] = await Promise.all([
      this.authz.list({ subjectType: 'user', subjectId: principal.id }),
      this.authz.capabilities(principal),
    ]);
    return { relationships, permissions };
  }

  activity(userId: string, take = ACTIVITY_LIMIT) {
    return this.prisma.auditEvent.findMany({
      where: { actorType: 'user', actorId: userId },
      orderBy: { at: 'desc' },
      take,
    });
  }

  async export(principal: UserPrincipal) {
    const userId = principal.id;
    const [
      profile,
      identities,
      passkeys,
      devices,
      sessions,
      tokens,
      access,
      activity,
      invitations,
    ] = await Promise.all([
      this.profile(userId),
      this.identities(userId),
      this.passkeys(userId),
      this.prisma.deviceKey.findMany({
        where: { userId },
        select: {
          id: true,
          name: true,
          algorithm: true,
          createdAt: true,
          lastUsedAt: true,
        },
      }),
      this.prisma.session.findMany({
        where: { userId },
        select: {
          id: true,
          kind: true,
          ip: true,
          userAgent: true,
          authMethods: true,
          createdAt: true,
          lastSeenAt: true,
          revokedAt: true,
          revokedReason: true,
        },
      }),
      this.prisma.apiToken.findMany({
        where: { userId },
        select: {
          id: true,
          name: true,
          prefix: true,
          scopes: true,
          createdAt: true,
          expiresAt: true,
          lastUsedAt: true,
          revokedAt: true,
        },
      }),
      this.access(principal),
      this.activity(userId, EXPORT_ACTIVITY_LIMIT),
      this.prisma.invitationUse.findMany({
        where: { userId },
        select: { invitationId: true, usedAt: true },
      }),
    ]);
    return {
      exportedAt: new Date(),
      profile,
      identities,
      passkeys,
      devices,
      sessions,
      tokens,
      access,
      invitations,
      activity,
    };
  }
}
