import { Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';

import { unauthorized } from '@common/errors/api.errors';
import { ApiTokenService } from './api-token.service';
import type { Principal } from '@core/principal';
import { principalOf, setPrincipal } from './request-context';
import { SessionService } from './session.service';
import { tokenKind } from './tokens';

const BEARER = /^Bearer\s+(\S+)$/i;

@Injectable()
export class PrincipalResolver {
  constructor(
    private readonly sessions: SessionService,
    private readonly tokens: ApiTokenService,
  ) {}

  hasBearer(request: Request): boolean {
    return BEARER.test(request.headers.authorization ?? '');
  }

  async resolve(
    request: Request,
    response: Response,
  ): Promise<Principal | null> {
    const known = principalOf(request);
    if (known !== undefined) return known;
    const principal = await this.lookup(request, response);
    setPrincipal(request, principal);
    return principal;
  }

  private async lookup(
    request: Request,
    response: Response,
  ): Promise<Principal | null> {
    const header = request.headers.authorization;
    if (header) {
      const match = BEARER.exec(header);
      const token = match?.[1];
      if (!token)
        throw unauthorized('invalid_token', 'malformed authorization header');
      const kind = tokenKind(token);
      const principal =
        kind === 'access'
          ? await this.sessions.resolveAccess(token)
          : kind === 'api'
            ? await this.tokens.resolve(token, request)
            : null;
      if (!principal) throw unauthorized('invalid_token');
      return principal;
    }
    return this.sessions.resolveBrowser(request, response);
  }
}
