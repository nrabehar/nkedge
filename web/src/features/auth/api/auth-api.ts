import type {
	PublicKeyCredentialCreationOptionsJSON,
	PublicKeyCredentialRequestOptionsJSON,
	RegistrationResponseJSON,
	AuthenticationResponseJSON,
} from '@simplewebauthn/browser'
import { z } from 'zod'

import { buildUrl, http } from '$api/http-client'

import { modelSchema } from './schemas'

const sessionUserSchema = z.object({
	id: z.string(),
	displayName: z.string(),
	email: z.string().nullable(),
	avatarUrl: z.string().nullable(),
})

const principalSchema = z.discriminatedUnion('type', [
	z.object({ type: z.literal('dev') }),
	z.object({
		type: z.literal('user'),
		user: sessionUserSchema,
		via: z.string(),
		sessionId: z.string().nullable(),
		authTime: z.coerce.date().nullable(),
		recentUntil: z.coerce.date().nullable(),
		methods: z.array(z.string()),
	}),
	z.object({ type: z.literal('service_account'), id: z.string(), name: z.string() }),
])

const sessionSchema = z.object({
	devBypass: z.boolean(),
	principal: principalSchema.nullable(),
	permissions: z.array(z.string()),
})
export type Session = z.infer<typeof sessionSchema>

const SIGNUP_POLICIES = ['open', 'invitation', 'closed'] as const

const publicProviderSchema = z.object({
	slug: z.string(),
	name: z.string(),
	icon: z.string().nullable(),
	allowSignup: z.boolean(),
})

const providersSchema = z.object({
	providers: z.array(publicProviderSchema),
	signup: z.enum(SIGNUP_POLICIES),
	passkeys: z.boolean(),
})

const requestOptionsSchema = z.object({
	flowId: z.string(),
	options: z.custom<PublicKeyCredentialRequestOptionsJSON>(
		(value) => typeof value === 'object' && value !== null && 'challenge' in value,
	),
})

const creationOptionsSchema = z.object({
	flowId: z.string(),
	options: z.custom<PublicKeyCredentialCreationOptionsJSON>(
		(value) => typeof value === 'object' && value !== null && 'challenge' in value,
	),
})

const signInSchema = z.object({ kind: z.enum(['browser', 'native', 'reauthenticated']) })

const grantSchema = z.object({
	objectType: z.string(),
	objectId: z.string(),
	relation: z.string(),
})

const invitationPreviewSchema = z.object({
	valid: z.boolean(),
	reason: z.enum(['not_found', 'expired', 'revoked', 'used']).optional(),
	email: z.string().nullish(),
	note: z.string().optional(),
	grants: z.array(grantSchema).optional(),
	expiresAt: z.coerce.date().optional(),
})

export type OAuthIntent = 'signin' | 'link' | 'reauth'

export const authApi = {
	session: () =>
		http.get('/v1/auth/session', { schema: sessionSchema, retryOnUnauthorized: false }),
	providers: () => http.get('/v1/auth/providers', { schema: providersSchema }),
	model: () => http.get('/v1/access/model', { schema: modelSchema }),
	passkeyOptions: (purpose: 'signin' | 'reauth') =>
		http.post('/v1/auth/passkeys/options', {
			schema: requestOptionsSchema,
			body: { purpose },
			retryOnUnauthorized: false,
		}),
	passkeyVerify: (flowId: string, credential: AuthenticationResponseJSON) =>
		http.post('/v1/auth/passkeys/verify', {
			schema: signInSchema,
			body: { flowId, credential },
			retryOnUnauthorized: false,
		}),
	signupOptions: (displayName: string, invitation: string | undefined) =>
		http.post('/v1/auth/passkeys/signup/options', {
			schema: creationOptionsSchema,
			body: { displayName, ...(invitation ? { invitation } : {}) },
			retryOnUnauthorized: false,
		}),
	signup: (flowId: string, credential: RegistrationResponseJSON, name: string | undefined) =>
		http.post('/v1/auth/passkeys/signup', {
			schema: z.object({ signIn: signInSchema }),
			body: { flowId, credential, ...(name ? { name } : {}) },
			retryOnUnauthorized: false,
		}),
	logout: () =>
		http.post('/v1/auth/logout', { schema: z.unknown(), body: {}, retryOnUnauthorized: false }),
	invitation: (code: string) =>
		http.get(`/v1/auth/invitations/${encodeURIComponent(code)}`, {
			schema: invitationPreviewSchema,
		}),
	acceptInvitation: (code: string) =>
		http.post(`/v1/auth/invitations/${encodeURIComponent(code)}/accept`, {
			schema: z.object({ accepted: z.literal(true) }),
			body: {},
		}),
	oauthStartUrl: (
		slug: string,
		options: { intent?: OAuthIntent; returnTo?: string; invitation?: string } = {},
	) => {
		const url = buildUrl(`/v1/auth/oauth/${encodeURIComponent(slug)}/start`, {
			intent: options.intent,
			return_to: options.returnTo,
			invitation: options.invitation,
		})
		return url
	},
}
