import type { ClaimPaths } from './identity-presets';
import { OIDC_CLAIMS } from './identity-presets';

export interface ExternalProfile {
  subject: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  avatarUrl: string | null;
}

const MAX_TEXT = 320;

const readPath = (source: unknown, path: string): unknown => {
  if (!path) return undefined;
  let current: unknown = source;
  for (const key of path.split('.')) {
    if (typeof current !== 'object' || current === null) return undefined;
    current = Reflect.get(current, key);
  }
  return current;
};

const text = (value: unknown): string | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, MAX_TEXT) : null;
};

const flag = (value: unknown): boolean => value === true || value === 'true';

const httpsUrl = (value: unknown): string | null => {
  const candidate = text(value);
  if (!candidate) return null;
  try {
    return new URL(candidate).protocol === 'https:' ? candidate : null;
  } catch {
    return null;
  }
};

export const mergeClaimPaths = (custom: unknown): ClaimPaths => {
  const source = typeof custom === 'object' && custom !== null ? custom : {};
  const entries = Object.entries(source).filter(
    (entry): entry is [keyof ClaimPaths, string] =>
      entry[0] in OIDC_CLAIMS && typeof entry[1] === 'string',
  );
  return { ...OIDC_CLAIMS, ...Object.fromEntries(entries) };
};

export const profileFrom = (
  claims: unknown,
  paths: ClaimPaths,
): ExternalProfile | null => {
  const subject = text(readPath(claims, paths.subject));
  if (!subject) return null;
  const email = text(readPath(claims, paths.email))?.toLowerCase() ?? null;
  return {
    subject,
    email,
    emailVerified:
      email !== null && flag(readPath(claims, paths.emailVerified)),
    name: text(readPath(claims, paths.name)),
    avatarUrl: httpsUrl(readPath(claims, paths.avatar)),
  };
};

export interface ProviderEmail {
  email: string;
  primary: boolean;
  verified: boolean;
}

export const pickEmail = (list: unknown): ProviderEmail | null => {
  if (!Array.isArray(list)) return null;
  const emails = list.flatMap((item: unknown): ProviderEmail[] => {
    const email = text(readPath(item, 'email'))?.toLowerCase();
    if (!email) return [];
    return [
      {
        email,
        primary: flag(readPath(item, 'primary')),
        verified: flag(readPath(item, 'verified')),
      },
    ];
  });
  return (
    emails.find((item) => item.primary && item.verified) ??
    emails.find((item) => item.verified) ??
    null
  );
};

export const maskEmail = (email: string): string => {
  const [local = '', domain = ''] = email.split('@');
  const head = local.slice(0, Math.min(2, local.length));
  return `${head}${'•'.repeat(Math.max(1, local.length - head.length))}@${domain}`;
};

export const safeReturnPath = (value: unknown): string => {
  if (typeof value !== 'string') return '/';
  if (
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  ) {
    return '/';
  }
  try {
    const url = new URL(value, 'http://local.invalid');
    if (url.origin !== 'http://local.invalid') return '/';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/';
  }
};
