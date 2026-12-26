import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

import { KEY_BYTES, type MasterKey } from '$config/master-keys';

const ALGORITHM = 'aes-256-gcm';
const NONCE_BYTES = 12;
const TAG_BYTES = 16;

export interface SealedSecret {
  keyVersion: string;
  wrappedKey: Buffer;
  payload: Buffer;
}

const encrypt = (key: Buffer, plaintext: Buffer, aad: Buffer): Buffer => {
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, nonce);
  cipher.setAAD(aad);
  const body = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([nonce, body, cipher.getAuthTag()]);
};

const decrypt = (key: Buffer, sealed: Buffer, aad: Buffer): Buffer => {
  const nonce = sealed.subarray(0, NONCE_BYTES);
  const tag = sealed.subarray(sealed.length - TAG_BYTES);
  const body = sealed.subarray(NONCE_BYTES, sealed.length - TAG_BYTES);
  const decipher = createDecipheriv(ALGORITHM, key, nonce);
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]);
};

export const sealSecret = (
  value: string,
  name: string,
  master: MasterKey,
): SealedSecret => {
  const aad = Buffer.from(name, 'utf8');
  const dataKey = randomBytes(KEY_BYTES);
  return {
    keyVersion: master.version,
    wrappedKey: encrypt(master.key, dataKey, aad),
    payload: encrypt(dataKey, Buffer.from(value, 'utf8'), aad),
  };
};

export const openSecret = (
  sealed: SealedSecret,
  name: string,
  masters: MasterKey[],
): string => {
  const master = masters.find((item) => item.version === sealed.keyVersion);
  if (!master) {
    throw new Error(`master key ${sealed.keyVersion} is not available`);
  }
  const aad = Buffer.from(name, 'utf8');
  const dataKey = decrypt(master.key, sealed.wrappedKey, aad);
  return decrypt(dataKey, sealed.payload, aad).toString('utf8');
};
