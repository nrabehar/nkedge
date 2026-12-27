import type { Subject } from '@core/authz';

interface PrincipalBase {
  scopes: string[] | null;
}

export interface DevPrincipal extends PrincipalBase {
  type: 'dev';
}

export interface UserPrincipal extends PrincipalBase {
  type: 'user';
  id: string;
  via: 'browser' | 'native' | 'api_token';
  sessionId: string | null;
  tokenId: string | null;
  clientId: string | null;
  authTime: Date | null;
  methods: string[];
}

export interface ServicePrincipal extends PrincipalBase {
  type: 'service_account';
  id: string;
  via: 'api_token';
  tokenId: string;
}

export type Principal = DevPrincipal | UserPrincipal | ServicePrincipal;

export const DEV_PRINCIPAL: DevPrincipal = { type: 'dev', scopes: null };

export const subjectOf = (principal: Principal): Subject | null =>
  principal.type === 'dev' ? null : { type: principal.type, id: principal.id };

export const actorOf = (
  principal: Principal | null,
): { actorType: string; actorId: string | null } => {
  if (!principal) return { actorType: 'anonymous', actorId: null };
  if (principal.type === 'dev') return { actorType: 'dev', actorId: null };
  return { actorType: principal.type, actorId: principal.id };
};

export interface Owner {
  owner: string;
  userId: string | null;
}

export const ownerOf = (principal: Principal): Owner => {
  if (principal.type === 'dev') return { owner: 'dev', userId: null };
  return {
    owner: `${principal.type}:${principal.id}`,
    userId: principal.type === 'user' ? principal.id : null,
  };
};

export const isInteractive = (principal: Principal): boolean =>
  principal.type === 'dev' ||
  (principal.type === 'user' && principal.via !== 'api_token');

export const scopeAllows = (
  scopes: string[] | null,
  type: string,
  permission: string,
): boolean =>
  scopes === null ||
  scopes.some(
    (scope) =>
      scope === '*' ||
      scope === `${type}:*` ||
      scope === `${type}:${permission}`,
  );
