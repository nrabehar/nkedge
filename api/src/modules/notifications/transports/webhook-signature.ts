import { createHmac, randomBytes } from 'node:crypto';

const PREFIX = 'whsec_';

export const newSigningSecret = (): string =>
  `${PREFIX}${randomBytes(32).toString('base64')}`;

export const signWebhook = (
  secret: string,
  id: string,
  seconds: number,
  body: string,
): string =>
  `v1,${createHmac('sha256', Buffer.from(secret.slice(PREFIX.length), 'base64'))
    .update(`${id}.${seconds}.${body}`)
    .digest('base64')}`;
