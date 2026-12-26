import type { Request } from 'express';

import type { Principal } from '@core/principal';

const principals = new WeakMap<Request, Principal | null>();

export const setPrincipal = (
  request: Request,
  principal: Principal | null,
): void => {
  principals.set(request, principal);
};

export const principalOf = (request: Request): Principal | null | undefined =>
  principals.get(request);

export interface ClientInfo {
  ip: string | null;
  userAgent: string | null;
  requestId: string | null;
}

export const clientInfo = (request: Request): ClientInfo => {
  const agent = request.headers['user-agent'];
  const { id } = request as Request & { id?: unknown };
  return {
    ip: request.ip ?? null,
    userAgent: typeof agent === 'string' ? agent.slice(0, 512) : null,
    requestId: typeof id === 'string' ? id : null,
  };
};
