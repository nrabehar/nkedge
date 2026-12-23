import { generateKeyPairSync, sign } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { ApiError } from '@common/errors/api.errors';
import {
  parseDevicePublicKey,
  verifyDeviceSignature,
} from './device-keys.service';

const pair = (curve: string) =>
  generateKeyPairSync('ec', { namedCurve: curve });
const spki = (key: ReturnType<typeof pair>['publicKey']) =>
  key.export({ format: 'der', type: 'spki' }).toString('base64');

describe('device keys', () => {
  it('accepts a P-256 key and verifies a DER signature of the challenge', () => {
    const { publicKey, privateKey } = pair('prime256v1');
    const stored = parseDevicePublicKey(spki(publicKey));
    const challenge = 'abcDEF123';
    const signature = sign('sha256', Buffer.from(challenge), {
      key: privateKey,
      dsaEncoding: 'der',
    });
    expect(
      verifyDeviceSignature(stored, challenge, signature.toString('base64')),
    ).toBe(true);
    expect(
      verifyDeviceSignature(stored, 'other', signature.toString('base64')),
    ).toBe(false);
  });

  it('rejects a signature made by another key', () => {
    const stored = parseDevicePublicKey(spki(pair('prime256v1').publicKey));
    const other = pair('prime256v1').privateKey;
    const signature = sign('sha256', Buffer.from('x'), {
      key: other,
      dsaEncoding: 'der',
    });
    expect(
      verifyDeviceSignature(stored, 'x', signature.toString('base64')),
    ).toBe(false);
  });

  it('refuses other curves and garbage', () => {
    expect(() =>
      parseDevicePublicKey(spki(pair('secp384r1').publicKey)),
    ).toThrow(ApiError);
    expect(() => parseDevicePublicKey('aGVsbG8=')).toThrow(ApiError);
  });
});
