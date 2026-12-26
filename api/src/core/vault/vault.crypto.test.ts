import { randomBytes } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { parseMasterKeys, type MasterKey } from '$config/master-keys';

import { openSecret, sealSecret } from './vault.crypto';

const master = (version: string): MasterKey => ({
  version,
  key: randomBytes(32),
});

describe('vault crypto', () => {
  it('opens what it sealed', () => {
    const key = master('v1');
    const sealed = sealSecret('s3cret-value', 'capital.key', key);
    expect(openSecret(sealed, 'capital.key', [key])).toBe('s3cret-value');
  });

  it('does not store the value in clear', () => {
    const sealed = sealSecret('s3cret-value', 'name', master('v1'));
    expect(sealed.payload.toString('utf8')).not.toContain('s3cret-value');
  });

  it('refuses a secret opened under another name', () => {
    const key = master('v1');
    const sealed = sealSecret('value', 'one', key);
    expect(() => openSecret(sealed, 'two', [key])).toThrow();
  });

  it('refuses a wrong master key and a missing key version', () => {
    const sealed = sealSecret('value', 'one', master('v1'));
    expect(() => openSecret(sealed, 'one', [master('v1')])).toThrow();
    expect(() => openSecret(sealed, 'one', [master('v2')])).toThrow(
      /not available/,
    );
  });

  it('refuses a tampered payload', () => {
    const key = master('v1');
    const sealed = sealSecret('value', 'one', key);
    sealed.payload[sealed.payload.length - 1] ^= 1;
    expect(() => openSecret(sealed, 'one', [key])).toThrow();
  });

  it('opens secrets sealed with a retired key while a new one is active', () => {
    const old = master('v1');
    const sealed = sealSecret('value', 'one', old);
    expect(openSecret(sealed, 'one', [master('v2'), old])).toBe('value');
  });

  it('parses version:base64 master keys and rejects malformed ones', () => {
    const encoded = randomBytes(32).toString('base64');
    expect(parseMasterKeys(`v1:${encoded}`)[0]?.version).toBe('v1');
    expect(parseMasterKeys('')).toEqual([]);
    expect(() => parseMasterKeys('v1:short')).toThrow();
    expect(() => parseMasterKeys(encoded)).toThrow();
  });
});
