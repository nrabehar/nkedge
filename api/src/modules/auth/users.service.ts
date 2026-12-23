import { randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { conflict, forbidden, notFound } from '@common/errors/api.errors';
import type { AuthSettings } from '@core/auth/auth-settings';
import { AuthzService } from '@core/authz/authz.service';
import { PrismaService } from '@core/database/prisma.service';
import type { Prisma, User } from '$prisma/client';

const WEBAUTHN_ID_BYTES = 32;
const MAX_NAME = 80;

export interface NewUser {
  displayName: string;
  email: string | null;
  emailVerified: boolean;
  avatarUrl: string | null;
  webauthnId?: Uint8Array<ArrayBuffer>;
}

export const newWebauthnId = (): Uint8Array<ArrayBuffer> =>
  new Uint8Array(randomBytes(WEBAUTHN_ID_BYTES));

export const cleanDisplayName = (
  value: string | null | undefined,
  fallback: string,
): string => {
  const trimmed = (value ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
  return trimmed || fallback;
};

export const signupDecision = (
  settings: AuthSettings,
  options: { hasInvitation: boolean; providerAllowsSignup: boolean },
): 'allowed' | 'closed' => {
  if (options.hasInvitation) return 'allowed';
  if (settings.signup === 'open' && options.providerAllowsSignup)
    return 'allowed';
  return 'closed';
};

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
  ) {}

  create(input: NewUser, tx: Prisma.TransactionClient): Promise<User> {
    return tx.user.create({
      data: {
        displayName: input.displayName,
        email: input.email,
        emailVerified: input.emailVerified,
        avatarUrl: input.avatarUrl,
        webauthnId: input.webauthnId ?? newWebauthnId(),
      },
    });
  }

  async active(id: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw notFound('user_not_found');
    if (user.status !== 'active') throw forbidden('account_suspended');
    return user;
  }

  async verifiedEmailTaken(
    email: string | null,
    verified: boolean,
    exceptUserId?: string,
  ): Promise<boolean> {
    if (!email || !verified) return false;
    const found = await this.prisma.user.findFirst({
      where: {
        email,
        emailVerified: true,
        ...(exceptUserId ? { id: { not: exceptUserId } } : {}),
      },
      select: { id: true },
    });
    return found !== null;
  }

  async signInMethods(
    userId: string,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<number> {
    const [identities, passkeys] = await Promise.all([
      db.identity.count({ where: { userId } }),
      db.passkey.count({ where: { userId } }),
    ]);
    return identities + passkeys;
  }

  async assertKeepsAMethod(
    userId: string,
    db: Prisma.TransactionClient,
  ): Promise<void> {
    if ((await this.signInMethods(userId, db)) < 1) {
      throw conflict(
        'last_sign_in_method',
        'keep at least one passkey or linked account',
      );
    }
  }

  async remove(userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.authz.assertOwnersRemain(userId, tx);
      await this.authz.forgetObject('user', userId, tx);
      await tx.serviceAccount.updateMany({
        where: { createdById: userId },
        data: { createdById: null },
      });
      await tx.user.delete({ where: { id: userId } });
    });
  }
}
