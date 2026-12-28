import {
  DEV_PRINCIPAL,
  type Principal,
  type UserPrincipal,
} from '@core/principal';

const DEV_OWNER = 'dev';
const SEPARATOR = ':';

export const ownerOf = (principal: Principal): string =>
  principal.type === 'dev'
    ? DEV_OWNER
    : `${principal.type}${SEPARATOR}${principal.id}`;

export const userIdOf = (owner: string): string | undefined => {
  const [type, id] = owner.split(SEPARATOR);
  return type === 'user' ? id : undefined;
};

const userPrincipal = (id: string): UserPrincipal => ({
  type: 'user',
  id,
  via: 'browser',
  scopes: null,
  sessionId: null,
  tokenId: null,
  clientId: null,
  authTime: null,
  methods: [],
});

export const principalFor = (owner: string): Principal | undefined => {
  if (owner === DEV_OWNER) return DEV_PRINCIPAL;
  const [type, id] = owner.split(SEPARATOR);
  if (!id) return undefined;
  if (type === 'user') return userPrincipal(id);
  if (type === 'service_account') {
    return { type, id, via: 'api_token', scopes: null, tokenId: '' };
  }
  return undefined;
};
