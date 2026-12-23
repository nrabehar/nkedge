import { describe, expect, it } from 'vitest';

import {
  maskEmail,
  mergeClaimPaths,
  pickEmail,
  profileFrom,
  safeReturnPath,
} from './claims';

describe('profileFrom', () => {
  it('reads standard OpenID claims', () => {
    expect(
      profileFrom(
        {
          sub: 'abc',
          email: 'Ana@Example.com',
          email_verified: true,
          name: 'Ana',
          picture: 'https://img.example.com/a.png',
        },
        mergeClaimPaths({}),
      ),
    ).toEqual({
      subject: 'abc',
      email: 'ana@example.com',
      emailVerified: true,
      name: 'Ana',
      avatarUrl: 'https://img.example.com/a.png',
    });
  });

  it('follows custom paths and numeric subjects', () => {
    const profile = profileFrom(
      {
        id: 42,
        profile: { mail: 'x@y.z' },
        avatar_url: 'http://insecure/a.png',
      },
      mergeClaimPaths({
        subject: 'id',
        email: 'profile.mail',
        avatar: 'avatar_url',
      }),
    );
    expect(profile).toMatchObject({
      subject: '42',
      email: 'x@y.z',
      emailVerified: false,
      avatarUrl: null,
    });
  });

  it('refuses a profile without subject', () => {
    expect(profileFrom({ email: 'a@b.c' }, mergeClaimPaths({}))).toBeNull();
  });
});

describe('pickEmail', () => {
  it('prefers the primary verified address', () => {
    expect(
      pickEmail([
        { email: 'old@x.io', primary: false, verified: true },
        { email: 'Main@x.io', primary: true, verified: true },
      ]),
    ).toEqual({ email: 'main@x.io', primary: true, verified: true });
  });

  it('ignores unverified addresses', () => {
    expect(
      pickEmail([{ email: 'a@x.io', primary: true, verified: false }]),
    ).toBeNull();
  });
});

describe('safeReturnPath', () => {
  it.each([
    ['/admin?tab=1#x', '/admin?tab=1#x'],
    ['//evil.com', '/'],
    ['https://evil.com', '/'],
    ['/\\evil.com', '/'],
    [undefined, '/'],
    ['admin', '/'],
  ])('maps %s to %s', (input, expected) => {
    expect(safeReturnPath(input)).toBe(expected);
  });
});

describe('maskEmail', () => {
  it('hides most of the local part', () => {
    expect(maskEmail('nekena@example.com')).toBe('ne••••@example.com');
  });
});
