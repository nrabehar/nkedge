import { createPublicKey, verify } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { encryptPush, newPushIdentity, pushAuthorization } from './web-push';

describe('web push', () => {
  it('encrypts exactly like the example of RFC 8291', () => {
    const body = encryptPush(
      'When I grow up, I want to be a watermelon',
      {
        p256dh:
          'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
        auth: 'BTBZMqHH6r4Tts7J_aSIgg',
      },
      {
        salt: Buffer.from('DGv6ra1nlYgDCS1FRnbzlw', 'base64url'),
        privateKey: Buffer.from(
          'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
          'base64url',
        ),
      },
    );
    expect(body.toString('base64url')).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    );
  });

  it('signs a token the push service can verify', () => {
    const identity = newPushIdentity();
    const now = new Date('2026-12-27T00:00:00Z');
    const header = pushAuthorization(
      identity,
      'https://push.example.com/send/abc',
      'mailto:team@example.com',
      now,
    );
    const [, token = '', key] = /^vapid t=([^,]+), k=(.+)$/.exec(header) ?? [];
    expect(key).toBe(identity.publicKey);
    const [head = '', claims = '', signature = ''] = token.split('.');
    const body: unknown = JSON.parse(
      Buffer.from(claims, 'base64url').toString(),
    );
    expect(body).toEqual({
      aud: 'https://push.example.com',
      exp: now.getTime() / 1000 + 43_200,
      sub: 'mailto:team@example.com',
    });
    const point = Buffer.from(identity.publicKey, 'base64url');
    const publicKey = createPublicKey({
      format: 'jwk',
      key: {
        kty: 'EC',
        crv: 'P-256',
        x: point.subarray(1, 33).toString('base64url'),
        y: point.subarray(33).toString('base64url'),
      },
    });
    expect(
      verify(
        'sha256',
        Buffer.from(`${head}.${claims}`),
        { key: publicKey, dsaEncoding: 'ieee-p1363' },
        Buffer.from(signature, 'base64url'),
      ),
    ).toBe(true);
  });
});
