import type { Request } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const isUnsafeMethod = (method: string): boolean =>
  !SAFE_METHODS.has(method.toUpperCase());

const originOf = (value: string): string | null => {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
};

export const isAllowedOrigin = (
  request: Request,
  allowed: string[],
): boolean => {
  const origin = request.headers.origin;
  if (typeof origin === 'string' && origin !== 'null') {
    return allowed.includes(originOf(origin) ?? '');
  }
  if (origin === 'null') return false;
  const site = request.headers['sec-fetch-site'];
  if (typeof site === 'string')
    return site === 'same-origin' || site === 'none';
  return true;
};
