import { z } from 'zod';

const base64url = z.string().regex(/^[A-Za-z0-9_-]+$/);

export const oauthStartSchema = z.object({
  intent: z.enum(['signin', 'link', 'reauth']).default('signin'),
  return_to: z.string().max(500).optional(),
  invitation: z.string().max(200).optional(),
  login_hint: z.string().max(320).optional(),
  client_id: z.string().max(100).optional(),
  redirect_uri: z.string().max(500).optional(),
  code_challenge: base64url.min(43).max(128).optional(),
  code_challenge_method: z.literal('S256').optional(),
  state: z.string().max(500).optional(),
});
export type OAuthStart = z.infer<typeof oauthStartSchema>;

export const slugParamSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(40);

export const tokenRequestSchema = z.discriminatedUnion('grant_type', [
  z.strictObject({
    grant_type: z.literal('authorization_code'),
    code: z.string().min(10).max(200),
    code_verifier: base64url.min(43).max(128),
    client_id: z.string().min(1).max(100),
    redirect_uri: z.string().min(1).max(500),
  }),
  z.strictObject({
    grant_type: z.literal('refresh_token'),
    refresh_token: z.string().min(10).max(200),
    client_id: z.string().min(1).max(100),
  }),
]);
export type TokenRequest = z.infer<typeof tokenRequestSchema>;

export const revokeRequestSchema = z.strictObject({
  token: z.string().min(10).max(200),
  client_id: z.string().min(1).max(100),
});
export type RevokeRequest = z.infer<typeof revokeRequestSchema>;

const transportSchema = z.enum([
  'ble',
  'cable',
  'hybrid',
  'internal',
  'nfc',
  'smart-card',
  'usb',
]);

const extensionResultsSchema = z
  .object({
    appid: z.boolean().optional(),
    credProps: z.object({ rk: z.boolean().optional() }).optional(),
    hmacCreateSecret: z.boolean().optional(),
  })
  .default({});

const credentialBase = {
  id: base64url,
  rawId: base64url,
  type: z.literal('public-key'),
  authenticatorAttachment: z.enum(['platform', 'cross-platform']).optional(),
  clientExtensionResults: extensionResultsSchema,
};

const assertionSchema = z.object({
  ...credentialBase,
  response: z.object({
    clientDataJSON: base64url,
    authenticatorData: base64url,
    signature: base64url,
    userHandle: base64url.optional(),
  }),
});

const attestationSchema = z.object({
  ...credentialBase,
  response: z.object({
    clientDataJSON: base64url,
    attestationObject: base64url,
    authenticatorData: base64url.optional(),
    transports: z.array(transportSchema).max(10).optional(),
    publicKeyAlgorithm: z.number().int().optional(),
    publicKey: base64url.optional(),
  }),
});

export const passkeyOptionsSchema = z.strictObject({
  purpose: z.enum(['signin', 'reauth']).default('signin'),
});
export type PasskeyOptions = z.infer<typeof passkeyOptionsSchema>;

export const passkeyVerifySchema = z.strictObject({
  flowId: z.string().min(8).max(200),
  credential: assertionSchema,
  clientId: z.string().min(1).max(100).optional(),
});
export type PasskeyVerify = z.infer<typeof passkeyVerifySchema>;

export const passkeySignupOptionsSchema = z.strictObject({
  displayName: z.string().trim().min(1).max(80),
  invitation: z.string().max(200).optional(),
});
export type PasskeySignupOptions = z.infer<typeof passkeySignupOptionsSchema>;

export const passkeyRegisterSchema = z.strictObject({
  flowId: z.string().min(8).max(200),
  credential: attestationSchema,
  name: z.string().trim().min(1).max(80).optional(),
  clientId: z.string().min(1).max(100).optional(),
});
export type PasskeyRegister = z.infer<typeof passkeyRegisterSchema>;

export const deviceChallengeSchema = z.strictObject({
  deviceKeyId: z.uuid(),
});
export type DeviceChallenge = z.infer<typeof deviceChallengeSchema>;

export const deviceVerifySchema = z.strictObject({
  flowId: z.string().min(8).max(200),
  signature: z.base64().max(400),
  clientId: z.string().min(1).max(100),
  purpose: z.enum(['signin', 'reauth']).default('signin'),
});
export type DeviceVerify = z.infer<typeof deviceVerifySchema>;

export const invitationCodeSchema = z.string().min(10).max(200);

export const tokenInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.string().trim().min(1).max(120)).min(1).max(50),
  expiresAt: z.coerce.date().nullable().default(null),
});
export type TokenInput = z.infer<typeof tokenInputSchema>;
