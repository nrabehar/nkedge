import { z } from 'zod';

const nativeRequestSchema = z.object({
  clientId: z.string(),
  redirectUri: z.string(),
  codeChallenge: z.string(),
  appState: z.string().nullable(),
});
export type NativeRequest = z.infer<typeof nativeRequestSchema>;

export const codeGrantSchema = z.object({
  userId: z.string(),
  clientId: z.string(),
  redirectUri: z.string(),
  codeChallenge: z.string(),
  methods: z.array(z.string()),
});
export type CodeGrant = z.infer<typeof codeGrantSchema>;

export const oauthFlowSchema = z.object({
  providerId: z.string(),
  verifier: z.string(),
  nonce: z.string().nullable(),
  intent: z.enum(['signin', 'link', 'reauth']),
  returnTo: z.string(),
  invitation: z.string().nullable(),
  userId: z.string().nullable(),
  sessionId: z.string().nullable(),
  native: nativeRequestSchema.nullable(),
});
export type OAuthFlow = z.infer<typeof oauthFlowSchema>;

const authFlowSchema = z.object({
  kind: z.literal('auth'),
  challenge: z.string(),
  purpose: z.enum(['signin', 'reauth']),
  userId: z.string().nullable(),
  sessionId: z.string().nullable(),
});
export type AuthFlow = z.infer<typeof authFlowSchema>;

const registerFlowSchema = z.object({
  kind: z.literal('register'),
  challenge: z.string(),
  mode: z.enum(['add', 'signup']),
  userId: z.string().nullable(),
  webauthnId: z.string(),
  displayName: z.string(),
  invitation: z.string().nullable(),
});
export type RegisterFlow = z.infer<typeof registerFlowSchema>;

export const webauthnFlowSchema = z.discriminatedUnion('kind', [
  authFlowSchema,
  registerFlowSchema,
]);

export const deviceFlowSchema = z.object({
  deviceKeyId: z.string(),
  challenge: z.string(),
});
export type DeviceFlow = z.infer<typeof deviceFlowSchema>;
