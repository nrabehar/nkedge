import {
  createCipheriv,
  createECDH,
  createPrivateKey,
  hkdfSync,
  randomBytes,
  sign,
} from 'node:crypto';

const CURVE = 'prime256v1';
const RECORD_SIZE = 4096;
const LAST_RECORD = 2;
const TOKEN_SECONDS = 12 * 3600;

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushIdentity {
  publicKey: string;
  privateKey: string;
}

const bytes = (text: string): Buffer => Buffer.from(text, 'base64url');

const derive = (
  key: Buffer,
  salt: Buffer,
  info: Buffer,
  length: number,
): Buffer => Buffer.from(hkdfSync('sha256', key, salt, info, length));

export const newPushIdentity = (): PushIdentity => {
  const pair = createECDH(CURVE);
  const publicKey = pair.generateKeys('base64url');
  return {
    publicKey,
    privateKey: pair.getPrivateKey().toString('base64url').padStart(43, 'A'),
  };
};

export const encryptPush = (
  payload: string,
  target: Pick<PushTarget, 'p256dh' | 'auth'>,
  fixed?: { salt: Buffer; privateKey: Buffer },
): Buffer => {
  const pair = createECDH(CURVE);
  if (fixed) pair.setPrivateKey(fixed.privateKey);
  else pair.generateKeys();
  const senderKey = pair.getPublicKey();
  const receiverKey = bytes(target.p256dh);
  const salt = fixed?.salt ?? randomBytes(16);
  const material = derive(
    pair.computeSecret(receiverKey),
    bytes(target.auth),
    Buffer.concat([Buffer.from('WebPush: info\0'), receiverKey, senderKey]),
    32,
  );
  const key = derive(
    material,
    salt,
    Buffer.from('Content-Encoding: aes128gcm\0'),
    16,
  );
  const nonce = derive(
    material,
    salt,
    Buffer.from('Content-Encoding: nonce\0'),
    12,
  );
  const cipher = createCipheriv('aes-128-gcm', key, nonce);
  const sealed = Buffer.concat([
    cipher.update(Buffer.from(payload, 'utf8')),
    cipher.update(Buffer.from([LAST_RECORD])),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(RECORD_SIZE);
  return Buffer.concat([
    salt,
    size,
    Buffer.from([senderKey.length]),
    senderKey,
    sealed,
  ]);
};

const encoded = (value: unknown): string =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

export const pushAuthorization = (
  identity: PushIdentity,
  endpoint: string,
  contact: string,
  now: Date,
): string => {
  const point = bytes(identity.publicKey);
  const key = createPrivateKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      d: identity.privateKey,
      x: point.subarray(1, 33).toString('base64url'),
      y: point.subarray(33, 65).toString('base64url'),
    },
  });
  const claims = `${encoded({ typ: 'JWT', alg: 'ES256' })}.${encoded({
    aud: new URL(endpoint).origin,
    exp: Math.floor(now.getTime() / 1000) + TOKEN_SECONDS,
    sub: contact,
  })}`;
  const signature = sign('sha256', Buffer.from(claims), {
    key,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url');
  return `vapid t=${claims}.${signature}, k=${identity.publicKey}`;
};
