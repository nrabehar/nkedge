import { parseCookie } from 'cookie';
import type { CookieOptions, Request, Response } from 'express';

export type CookieName = 'session' | 'oauth';

const BASE_NAMES: Record<CookieName, string> = {
  session: 'nk_session',
  oauth: 'nk_oauth',
};

const cookieName = (name: CookieName, secure: boolean): string =>
  secure ? `__Host-${BASE_NAMES[name]}` : BASE_NAMES[name];

const options = (secure: boolean, maxAgeMs?: number): CookieOptions => ({
  httpOnly: true,
  secure,
  sameSite: 'lax',
  path: '/',
  ...(maxAgeMs === undefined ? {} : { maxAge: maxAgeMs }),
});

export const readCookie = (
  request: Request,
  name: CookieName,
  secure: boolean,
): string | undefined => {
  const header = request.headers.cookie;
  if (!header) return undefined;
  return parseCookie(header)[cookieName(name, secure)];
};

export const writeCookie = (
  response: Response,
  name: CookieName,
  value: string,
  secure: boolean,
  maxAgeMs: number,
): void => {
  response.cookie(cookieName(name, secure), value, options(secure, maxAgeMs));
};

export const clearCookie = (
  response: Response,
  name: CookieName,
  secure: boolean,
): void => {
  response.clearCookie(cookieName(name, secure), options(secure));
};
