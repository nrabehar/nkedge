import { Injectable } from '@nestjs/common';

import { AuthzService, PLATFORM_ID } from '@core/authz';
import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import { principalFor, userIdOf } from '#/notifications';
import type { AlertCondition } from './alert-conditions';

const PLATFORM_PERMISSION: Partial<Record<AlertCondition['kind'], string>> = {
  signal: 'use_signals',
  release: 'use_fundamentals',
  bias: 'use_fundamentals',
};

@Injectable()
export class AlertAccess {
  constructor(
    private readonly authz: AuthzService,
    private readonly prisma: PrismaService,
  ) {}

  async allows(
    principal: Principal,
    kind: AlertCondition['kind'],
    instrumentId: string | null,
  ): Promise<boolean> {
    const permission =
      PLATFORM_PERMISSION[kind] ??
      (instrumentId === null && kind !== 'scan' ? 'view_monitor' : undefined);
    if (
      permission &&
      !(await this.authz.check(principal, 'platform', PLATFORM_ID, permission))
    ) {
      return false;
    }
    return instrumentId === null || this.seesMarket(principal, instrumentId);
  }

  seesMarket(principal: Principal, instrumentId: string): Promise<boolean> {
    return this.authz.check(principal, 'instrument', instrumentId, 'view');
  }

  async ownerAllows(
    owner: string,
    kind: AlertCondition['kind'],
    instrumentId: string | null,
  ): Promise<boolean> {
    const principal = await this.activePrincipal(owner);
    return principal !== undefined
      ? this.allows(principal, kind, instrumentId)
      : false;
  }

  async activePrincipal(owner: string): Promise<Principal | undefined> {
    const userId = userIdOf(owner);
    if (userId) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { status: true },
      });
      if (user?.status !== 'active') return undefined;
    }
    return principalFor(owner);
  }
}
