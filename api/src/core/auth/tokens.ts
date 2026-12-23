import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const TOKEN_KINDS = [
  'session',
  'access',
  'refresh',
  'api',
  'invitation',
  'code',
] as const;

export type TokenKind = (typeof TOKEN_KINDS)[number];

const PREFIXES: Record<TokenKind, string> = {
  session: 'nks',
  access: 'nka',
  refresh: 'nkr',
  api: 'nkt',
  invitation: 'nki',
  code: 'nkc',
};

const KIND_BY_PREFIX = new Map<string, TokenKind>(
  TOKEN_KINDS.map((kind) => [PREFIXES[kind], kind]),
);

const SECRET_BYTES = 32;

export const newToken = (kind: TokenKind): string =>
  `${PREFIXES[kind]}_${randomBytes(SECRET_BYTES).toString('base64url')}`;

export const tokenKind = (token: string): TokenKind | undefined => {
  const prefix = token.slice(0, token.indexOf('_'));
  return KIND_BY_PREFIX.get(prefix);
};

export const hashToken = (token: string): string =>
  createHash('sha256').update(token, 'utf8').digest('hex');

export const randomId = (bytes = 24): string =>
  randomBytes(bytes).toString('base64url');

export const pkceChallenge = (verifier: string): string =>
  createHash('sha256').update(verifier, 'ascii').digest('base64url');

export const sameSecret = (left: string, right: string): boolean => {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
};

export const tokenPreview = (token: string): string => token.slice(0, 10);
