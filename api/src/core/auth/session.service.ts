import { Inject, Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Redis } from 'ioredis';

import { unauthorized } from '@common/errors/api.errors';
import { PrismaService } from '@core/database/prisma.service';
import { REDIS_CLIENT } from '@core/redis/redis.constants';
import { ConfigService } from '$config/config.service';
import { AuditService } from './audit.service';
import { AuthSettingsService } from './auth-settings.service';
import { clearCookie, readCookie, writeCookie } from './cookies';
import type { UserPrincipal } from './principal';
import { clientInfo } from './request-context';
import { hashToken, newToken } from './tokens';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const TOUCH_EVERY_MS = MINUTE;
const ACCESS_KEY = 'auth:access:';

export interface NativeTokens {
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
  expires_in: number;
  session_id: string;
}

export interface SessionStart {
  userId: string;
  methods: string[];
  request: Request;
}

const sessionInclude = { user: { select: { status: true } } } as const;

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly settings: AuthSettingsService,
    private readonly audit: AuditService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  private get secure(): boolean {
    return this.config.auth.secureCookies;
  }

  async startBrowser(start: SessionStart, response: Response): Promise<string> {
    const settings = await this.settings.get();
    const now = Date.now();
    const secret = newToken('session');
    const info = clientInfo(start.request);
    const previous = readCookie(start.request, 'session', this.secure);
    if (previous) {
      await this.revokeBySecret(previous, 'replaced');
    }
    const session = await this.prisma.session.create({
      data: {
        userId: start.userId,
        kind: 'browser',
        secretHash: hashToken(secret),
        authTime: new Date(now),
        authMethods: start.methods,
        ip: info.ip,
        userAgent: info.userAgent,
        idleExpiresAt: new Date(now + settings.browserIdleHours * HOUR),
        expiresAt: new Date(now + settings.browserMaxDays * DAY),
      },
    });
    await this.prisma.user.update({
      where: { id: start.userId },
      data: { lastSignInAt: new Date(now) },
    });
    writeCookie(
      response,
      'session',
      secret,
      this.secure,
      settings.browserMaxDays * DAY,
    );
    return session.id;
  }

  async startNative(
    start: SessionStart & { clientId: string; deviceKeyId?: string | null },
  ): Promise<NativeTokens> {
    const settings = await this.settings.get();
    const now = Date.now();
    const refresh = newToken('refresh');
    const info = clientInfo(start.request);
    const session = await this.prisma.session.create({
      data: {
        userId: start.userId,
        kind: 'native',
        secretHash: hashToken(refresh),
        clientId: start.clientId,
        deviceKeyId: start.deviceKeyId ?? null,
        authTime: new Date(now),
        authMethods: start.methods,
        ip: info.ip,
        userAgent: info.userAgent,
        idleExpiresAt: new Date(now + settings.nativeIdleDays * DAY),
        expiresAt: new Date(now + settings.nativeMaxDays * DAY),
      },
    });
    await this.prisma.user.update({
      where: { id: start.userId },
      data: { lastSignInAt: new Date(now) },
    });
    return this.issueAccess(session.id, refresh, settings.accessTokenMinutes);
  }

  private async issueAccess(
    sessionId: string,
    refresh: string,
    minutes: number,
  ): Promise<NativeTokens> {
    const access = newToken('access');
    await this.redis.set(
      `${ACCESS_KEY}${hashToken(access)}`,
      sessionId,
      'EX',
      minutes * 60,
    );
    return {
      access_token: access,
      refresh_token: refresh,
      token_type: 'Bearer',
      expires_in: minutes * 60,
      session_id: sessionId,
    };
  }

  async refresh(
    refreshToken: string,
    clientId: string,
    request: Request,
  ): Promise<NativeTokens> {
    const hash = hashToken(refreshToken);
    const session = await this.prisma.session.findFirst({
      where: {
        kind: 'native',
        OR: [{ secretHash: hash }, { previousSecretHash: hash }],
      },
      include: {
        ...sessionInclude,
        client: { select: { clientId: true, enabled: true } },
      },
    });
    if (!session) throw unauthorized('invalid_grant');
    if (session.previousSecretHash === hash && session.secretHash !== hash) {
      await this.revoke(session.id, 'refresh_reuse');
      await this.audit.record({
        action: 'auth.refresh_reuse',
        outcome: 'denied',
        actor: { actorType: 'user', actorId: session.userId },
        sessionId: session.id,
        request,
      });
      throw unauthorized(
        'invalid_grant',
        'refresh token reuse detected; the session was closed',
      );
    }
    const now = Date.now();
    if (
      session.revokedAt ||
      session.expiresAt.getTime() <= now ||
      session.idleExpiresAt.getTime() <= now ||
      session.user.status !== 'active' ||
      !session.client?.enabled ||
      session.client.clientId !== clientId
    ) {
      throw unauthorized('invalid_grant');
    }
    const settings = await this.settings.get();
    const next = newToken('refresh');
    const info = clientInfo(request);
    const updated = await this.prisma.session.updateMany({
      where: { id: session.id, secretHash: hash },
      data: {
        previousSecretHash: hash,
        secretHash: hashToken(next),
        rotatedAt: new Date(now),
        lastSeenAt: new Date(now),
        ip: info.ip,
        idleExpiresAt: new Date(
          Math.min(
            now + settings.nativeIdleDays * DAY,
            session.expiresAt.getTime(),
          ),
        ),
      },
    });
    if (updated.count !== 1) throw unauthorized('invalid_grant');
    return this.issueAccess(session.id, next, settings.accessTokenMinutes);
  }

  async resolveBrowser(
    request: Request,
    response: Response,
  ): Promise<UserPrincipal | null> {
    const secret = readCookie(request, 'session', this.secure);
    if (!secret) return null;
    const session = await this.prisma.session.findUnique({
      where: { secretHash: hashToken(secret) },
      include: sessionInclude,
    });
    const now = Date.now();
    if (
      !session ||
      session.kind !== 'browser' ||
      session.revokedAt ||
      session.expiresAt.getTime() <= now ||
      session.idleExpiresAt.getTime() <= now ||
      session.user.status !== 'active'
    ) {
      clearCookie(response, 'session', this.secure);
      return null;
    }
    if (now - session.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
      const settings = await this.settings.get();
      await this.prisma.session.update({
        where: { id: session.id },
        data: {
          lastSeenAt: new Date(now),
          idleExpiresAt: new Date(
            Math.min(
              now + settings.browserIdleHours * HOUR,
              session.expiresAt.getTime(),
            ),
          ),
        },
      });
    }
    return {
      type: 'user',
      id: session.userId,
      via: 'browser',
      sessionId: session.id,
      tokenId: null,
      clientId: null,
      authTime: session.authTime,
      methods: session.authMethods,
      scopes: null,
    };
  }

  async resolveAccess(token: string): Promise<UserPrincipal | null> {
    const sessionId = await this.redis.get(`${ACCESS_KEY}${hashToken(token)}`);
    if (!sessionId) return null;
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: sessionInclude,
    });
    const now = Date.now();
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= now ||
      session.user.status !== 'active'
    ) {
      return null;
    }
    if (now - session.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: { lastSeenAt: new Date(now) },
      });
    }
    return {
      type: 'user',
      id: session.userId,
      via: 'native',
      sessionId: session.id,
      tokenId: null,
      clientId: session.clientId,
      authTime: session.authTime,
      methods: session.authMethods,
      scopes: null,
    };
  }

  async markReauthenticated(sessionId: string, method: string): Promise<void> {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });
    if (!session) return;
    await this.prisma.session.update({
      where: { id: sessionId },
      data: {
        authTime: new Date(),
        authMethods: [...new Set([...session.authMethods, method])],
      },
    });
  }

  async revoke(sessionId: string, reason: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  async revokeBySecret(secret: string, reason: string): Promise<string | null> {
    const session = await this.prisma.session.findFirst({
      where: {
        OR: [
          { secretHash: hashToken(secret) },
          { previousSecretHash: hashToken(secret) },
        ],
      },
      select: { id: true },
    });
    if (!session) return null;
    await this.revoke(session.id, reason);
    return session.id;
  }

  async revokeAll(
    userId: string,
    reason: string,
    exceptSessionId?: string | null,
  ): Promise<number> {
    const result = await this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
    return result.count;
  }

  endBrowser(response: Response): void {
    clearCookie(response, 'session', this.secure);
  }
}
