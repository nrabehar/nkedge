import {
  Injectable,
  InternalServerErrorException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

import { badRequest, forbidden, unauthorized } from '@common/errors/api.errors';
import { AuthzService } from '@core/authz/authz.service';
import { ConfigService } from '$config/config.service';
import {
  ACCESS_FLAGS,
  ACCESS_POLICY,
  type AccessCheck,
  type AccessFlags,
  type AccessPolicy,
  type IdSelector,
} from './access.decorators';
import { AuditService } from './audit.service';
import { AuthSettingsService } from './auth-settings.service';
import { isAllowedOrigin, isUnsafeMethod } from './origin';
import { DEV_PRINCIPAL, isInteractive, type Principal } from './principal';
import { PrincipalResolver } from './principal-resolver.service';
import { setPrincipal } from './request-context';

const MINUTE = 60_000;

const asStrings = (value: unknown, many: boolean): string[] => {
  const items = Array.isArray(value)
    ? value
    : value === undefined
      ? []
      : [value];
  const strings = items.filter(
    (item): item is string => typeof item === 'string',
  );
  const values = many
    ? strings.flatMap((item) => item.split(','))
    : strings.slice(0, 1);
  return [...new Set(values.map((item) => item.trim()).filter(Boolean))];
};

const selectIds = (request: Request, selector: IdSelector): string[] => {
  if (selector.from === 'constant') return [selector.value];
  if (selector.from === 'param') {
    return asStrings(request.params[selector.key], false);
  }
  const values: Record<string, unknown> = { ...request.query };
  return asStrings(values[selector.key], selector.many);
};

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly resolver: PrincipalResolver,
    private readonly authz: AuthzService,
    private readonly config: ConfigService,
    private readonly settings: AuthSettingsService,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const policy = this.reflector.getAllAndOverride<AccessPolicy | undefined>(
      ACCESS_POLICY,
      targets,
    );
    const flags = this.reflector.getAllAndOverride<AccessFlags | undefined>(
      ACCESS_FLAGS,
      targets,
    );
    if (!policy)
      throw new InternalServerErrorException('access policy missing');

    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    if (
      isUnsafeMethod(request.method) &&
      !isAllowedOrigin(request, this.allowedOrigins())
    ) {
      throw forbidden('origin_rejected', 'the request origin is not allowed');
    }

    let principal = await this.resolver.resolve(request, response);
    if (policy.kind === 'public') return true;

    if (!principal) {
      if (!this.config.auth.devBypass)
        throw unauthorized('authentication_required');
      principal = DEV_PRINCIPAL;
      setPrincipal(request, principal);
    }

    if (flags?.interactive && !isInteractive(principal)) {
      throw forbidden('interactive_session_required');
    }
    if (flags?.recentAuth) await this.requireRecent(principal);

    if (policy.kind === 'checks') {
      for (const check of policy.checks)
        await this.enforce(request, principal, check);
    }
    return true;
  }

  private allowedOrigins(): string[] {
    return [this.config.auth.publicOrigin, ...this.config.app.corsOrigins];
  }

  private async requireRecent(principal: Principal): Promise<void> {
    if (principal.type === 'dev') return;
    if (principal.type !== 'user' || !principal.authTime) {
      throw forbidden('interactive_session_required');
    }
    const { recentAuthMinutes } = await this.settings.get();
    if (
      Date.now() - principal.authTime.getTime() >
      recentAuthMinutes * MINUTE
    ) {
      throw unauthorized('reauthentication_required');
    }
  }

  private async enforce(
    request: Request,
    principal: Principal,
    check: AccessCheck,
  ): Promise<void> {
    const ids = selectIds(request, check.id);
    if (ids.length === 0) throw badRequest('missing_resource_id');
    const allowed = await this.authz.filter(
      principal,
      check.type,
      ids,
      check.permission,
    );
    if (allowed.size === ids.length) return;
    if (isUnsafeMethod(request.method)) {
      await this.audit.record({
        action: 'access.denied',
        outcome: 'denied',
        principal,
        target: {
          type: check.type,
          id: ids.filter((id) => !allowed.has(id)).join(','),
        },
        request,
        details: {
          permission: check.permission,
          route: `${request.method} ${request.path}`,
        },
      });
    }
    throw forbidden('forbidden', `${check.type}#${check.permission}`);
  }
}
