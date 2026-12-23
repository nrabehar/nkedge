import {
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

import { PLATFORM_ID } from '@core/authz/nkedge-model';
import { unauthorized } from '@common/errors/api.errors';
import type { Principal } from './principal';
import { principalOf } from './request-context';

export type IdSelector =
  | { from: 'param' | 'query'; key: string; many: boolean }
  | { from: 'constant'; value: string };

export interface AccessCheck {
  type: string;
  permission: string;
  id: IdSelector;
}

export type AccessPolicy =
  | { kind: 'public' }
  | { kind: 'authenticated' }
  | { kind: 'checks'; checks: AccessCheck[] };

export interface AccessFlags {
  interactive: boolean;
  recentAuth: boolean;
}

export const ACCESS_POLICY = Symbol('access-policy');
export const ACCESS_FLAGS = Symbol('access-flags');

export const fromParam = (key: string): IdSelector => ({
  from: 'param',
  key,
  many: false,
});
export const fromQuery = (
  key: string,
  options: { many?: boolean } = {},
): IdSelector => ({
  from: 'query',
  key,
  many: options.many ?? false,
});

export const Public = () =>
  SetMetadata(ACCESS_POLICY, { kind: 'public' } satisfies AccessPolicy);

export const Authenticated = () =>
  SetMetadata(ACCESS_POLICY, { kind: 'authenticated' } satisfies AccessPolicy);

export const Allow = (...checks: [string, string, IdSelector?][]) =>
  SetMetadata(ACCESS_POLICY, {
    kind: 'checks',
    checks: checks.map(([type, permission, id]) => ({
      type,
      permission,
      id: id ?? { from: 'constant', value: PLATFORM_ID },
    })),
  } satisfies AccessPolicy);

export const Platform = (permission: string) => Allow(['platform', permission]);

export const Interactive = () =>
  SetMetadata(ACCESS_FLAGS, {
    interactive: true,
    recentAuth: false,
  } satisfies AccessFlags);

export const RecentAuth = () =>
  SetMetadata(ACCESS_FLAGS, {
    interactive: true,
    recentAuth: true,
  } satisfies AccessFlags);

export const CurrentPrincipal = createParamDecorator(
  (_: unknown, context: ExecutionContext): Principal => {
    const principal = principalOf(context.switchToHttp().getRequest<Request>());
    if (!principal) throw unauthorized('authentication_required');
    return principal;
  },
);

export const OptionalPrincipal = createParamDecorator(
  (_: unknown, context: ExecutionContext): Principal | null =>
    principalOf(context.switchToHttp().getRequest<Request>()) ?? null,
);
