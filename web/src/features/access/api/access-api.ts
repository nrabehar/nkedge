import { z } from 'zod'

import { http } from '$api/http-client'
import {
	apiTokenSchema,
	auditEventSchema,
	createdTokenSchema,
	labelledRelationshipSchema,
	relationshipSchema,
	type TokenInput,
} from '#/auth'

const none = { schema: z.unknown() }

const countsSchema = z.object({ identities: z.number(), passkeys: z.number(), devices: z.number() })

const userRowSchema = z.object({
	id: z.string(),
	displayName: z.string(),
	email: z.string().nullable(),
	emailVerified: z.boolean(),
	avatarUrl: z.string().nullable(),
	status: z.enum(['active', 'suspended']),
	owner: z.boolean(),
	createdAt: z.coerce.date(),
	lastSignInAt: z.coerce.date().nullable(),
	counts: countsSchema,
})

const userDetailSchema = z.object({
	id: z.string(),
	displayName: z.string(),
	email: z.string().nullable(),
	emailVerified: z.boolean(),
	avatarUrl: z.string().nullable(),
	status: z.enum(['active', 'suspended']),
	suspendedAt: z.coerce.date().nullable(),
	suspendedReason: z.string().nullable(),
	createdAt: z.coerce.date(),
	lastSignInAt: z.coerce.date().nullable(),
	identities: z.array(
		z.object({
			id: z.string(),
			provider: z.object({ slug: z.string(), name: z.string() }),
			email: z.string().nullable(),
			emailVerified: z.boolean(),
			createdAt: z.coerce.date(),
			lastUsedAt: z.coerce.date().nullable(),
		}),
	),
	passkeys: z.array(
		z.object({
			id: z.string(),
			name: z.string(),
			deviceType: z.string(),
			backedUp: z.boolean(),
			createdAt: z.coerce.date(),
			lastUsedAt: z.coerce.date().nullable(),
		}),
	),
	devices: z.array(
		z.object({
			id: z.string(),
			name: z.string(),
			createdAt: z.coerce.date(),
			lastUsedAt: z.coerce.date().nullable(),
		}),
	),
	sessions: z.array(
		z.object({
			id: z.string(),
			kind: z.enum(['browser', 'native']),
			ip: z.string().nullable(),
			userAgent: z.string().nullable(),
			authMethods: z.array(z.string()),
			createdAt: z.coerce.date(),
			lastSeenAt: z.coerce.date(),
		}),
	),
	tokens: z.array(apiTokenSchema),
	relationships: z.array(relationshipSchema),
	permissions: z.array(z.string()),
})

const groupSchema = z.object({
	id: z.string(),
	name: z.string(),
	description: z.string(),
	members: z.number().optional(),
	createdAt: z.coerce.date(),
})

const serviceAccountSchema = z.object({
	id: z.string(),
	name: z.string(),
	description: z.string(),
	disabled: z.boolean(),
	createdById: z.string().nullable(),
	createdAt: z.coerce.date(),
	activeTokens: z.number(),
})

const claimsSchema = z.object({
	subject: z.string().optional(),
	email: z.string().optional(),
	emailVerified: z.string().optional(),
	name: z.string().optional(),
	avatar: z.string().optional(),
})
export type ClaimPaths = z.infer<typeof claimsSchema>

const PROTOCOLS = ['oidc', 'oauth2'] as const
export type Protocol = (typeof PROTOCOLS)[number]

const providerSchema = z.object({
	id: z.string(),
	slug: z.string(),
	name: z.string(),
	icon: z.string().nullable(),
	protocol: z.enum(PROTOCOLS),
	issuer: z.string().nullable(),
	authorizationEndpoint: z.string().nullable(),
	tokenEndpoint: z.string().nullable(),
	userinfoEndpoint: z.string().nullable(),
	emailsEndpoint: z.string().nullable(),
	clientId: z.string(),
	clientSecret: z.string(),
	scopes: z.array(z.string()),
	claims: claimsSchema,
	enabled: z.boolean(),
	allowSignup: z.boolean(),
	callbackUrl: z.string(),
	createdAt: z.coerce.date(),
	updatedAt: z.coerce.date(),
})
export type IdentityProvider = z.infer<typeof providerSchema>

const presetSchema = z.object({
	key: z.string(),
	name: z.string(),
	icon: z.string(),
	protocol: z.enum(PROTOCOLS),
	issuer: z.string().nullable(),
	authorizationEndpoint: z.string().nullable(),
	tokenEndpoint: z.string().nullable(),
	userinfoEndpoint: z.string().nullable(),
	emailsEndpoint: z.string().nullable(),
	scopes: z.array(z.string()),
	claims: claimsSchema,
	callbackUrl: z.string(),
})
export type ProviderPreset = z.infer<typeof presetSchema>

export type ProviderInput = Omit<IdentityProvider, 'id' | 'callbackUrl' | 'createdAt' | 'updatedAt'>

const providerTestSchema = z.object({
	ok: z.boolean(),
	message: z.string().optional(),
	endpoints: z.record(z.string(), z.string()).optional(),
})

const PLATFORMS = ['ios', 'android'] as const
export type ClientPlatform = (typeof PLATFORMS)[number]

const clientSchema = z.object({
	id: z.string(),
	clientId: z.string(),
	name: z.string(),
	platform: z.enum(PLATFORMS),
	appId: z.string(),
	redirectUris: z.array(z.string()),
	certificateHashes: z.array(z.string()),
	enabled: z.boolean(),
	createdAt: z.coerce.date(),
})
export type NativeClient = z.infer<typeof clientSchema>
export type ClientInput = Omit<NativeClient, 'id' | 'createdAt'>

const grantSchema = z.object({ objectType: z.string(), objectId: z.string(), relation: z.string() })
export type InvitationGrant = z.infer<typeof grantSchema>

const invitationSchema = z.object({
	id: z.string(),
	email: z.string().nullable(),
	note: z.string(),
	grants: z.array(grantSchema),
	createdById: z.string().nullable(),
	maxUses: z.number(),
	uses: z.number(),
	expiresAt: z.coerce.date(),
	revokedAt: z.coerce.date().nullable(),
	createdAt: z.coerce.date(),
	status: z.enum(['active', 'expired', 'revoked', 'used']),
})

export interface InvitationInput {
	email: string | null
	note: string
	grants: InvitationGrant[]
	expiresInDays?: number
	maxUses: number
}

const SIGNUP = ['open', 'invitation', 'closed'] as const

const settingsSchema = z.object({
	signup: z.enum(SIGNUP),
	browserIdleHours: z.number(),
	browserMaxDays: z.number(),
	nativeIdleDays: z.number(),
	nativeMaxDays: z.number(),
	accessTokenMinutes: z.number(),
	recentAuthMinutes: z.number(),
	invitationDays: z.number(),
	auditRetentionDays: z.number(),
})
export type AuthSettings = z.infer<typeof settingsSchema>
export const SIGNUP_POLICIES = SIGNUP

export interface RelationshipInput {
	objectType: string
	objectId: string
	relation: string
	subjectType: string
	subjectId: string
	subjectRelation: string
	expiresAt?: Date | null
}

export interface ExplainNode {
	kind: string
	label: string
	allowed: boolean
	children: ExplainNode[]
}
const explainSchema: z.ZodType<ExplainNode> = z.lazy(() =>
	z.object({
		kind: z.string(),
		label: z.string(),
		allowed: z.boolean(),
		children: z.array(explainSchema),
	}),
)

export interface ExpandNode {
	kind: string
	label: string
	children: ExpandNode[]
}
const expandSchema: z.ZodType<ExpandNode> = z.lazy(() =>
	z.object({ kind: z.string(), label: z.string(), children: z.array(expandSchema) }),
)

export interface RelationshipFilter {
	objectType?: string
	objectId?: string
	relation?: string
	subjectType?: string
	subjectId?: string
}

export interface AuditFilter {
	action?: string
	outcome?: string
	actorType?: string
	actorId?: string
	targetType?: string
	targetId?: string
	before?: string
	limit?: number
}

const labelledSchema = z.object({ id: z.string(), label: z.string() })
export type Labelled = z.infer<typeof labelledSchema>

export const accessApi = {
	objects: (type: string, q: string) =>
		http.get(`/v1/access/objects/${type}`, { schema: z.array(labelledSchema), query: { q } }),
	relationships: (filter: RelationshipFilter = {}) =>
		http.get('/v1/access/relationships', {
			schema: z.array(labelledRelationshipSchema),
			query: { ...filter },
		}),
	grant: (input: RelationshipInput) =>
		http.post('/v1/access/relationships', { schema: relationshipSchema, body: input }),
	revoke: (input: RelationshipInput) =>
		http.post('/v1/access/relationships/revoke', {
			...none,
			body: { ...input, expiresAt: null },
		}),
	explain: (input: {
		subjectType: string
		subjectId: string
		objectType: string
		objectId: string
		permission: string
	}) => http.post('/v1/access/explain', { schema: explainSchema, body: input }),
	expand: (objectType: string, objectId: string, permission: string) =>
		http.get('/v1/access/expand', {
			schema: expandSchema,
			query: { objectType, objectId, permission },
		}),
	users: (query: { q?: string; status?: string } = {}) =>
		http.get('/v1/admin/users', { schema: z.array(userRowSchema), query }),
	user: (id: string) => http.get(`/v1/admin/users/${id}`, { schema: userDetailSchema }),
	suspend: (id: string, reason: string) =>
		http.post(`/v1/admin/users/${id}/suspend`, { ...none, body: { reason } }),
	reactivate: (id: string) =>
		http.post(`/v1/admin/users/${id}/reactivate`, { ...none, body: {} }),
	signOutUser: (id: string) => http.post(`/v1/admin/users/${id}/sign-out`, { ...none, body: {} }),
	revokeUserToken: (id: string, tokenId: string) =>
		http.delete(`/v1/admin/users/${id}/tokens/${tokenId}`, none),
	removeUser: (id: string) => http.delete(`/v1/admin/users/${id}`, none),
	groups: () => http.get('/v1/admin/groups', { schema: z.array(groupSchema) }),
	createGroup: (body: { name: string; description: string }) =>
		http.post('/v1/admin/groups', { schema: groupSchema, body }),
	updateGroup: (id: string, body: { name?: string; description?: string }) =>
		http.patch(`/v1/admin/groups/${id}`, { schema: groupSchema, body }),
	removeGroup: (id: string) => http.delete(`/v1/admin/groups/${id}`, none),
	serviceAccounts: () =>
		http.get('/v1/admin/service-accounts', { schema: z.array(serviceAccountSchema) }),
	createServiceAccount: (body: { name: string; description: string }) =>
		http.post('/v1/admin/service-accounts', { ...none, body }),
	updateServiceAccount: (
		id: string,
		body: { name?: string; description?: string; disabled?: boolean },
	) => http.patch(`/v1/admin/service-accounts/${id}`, { ...none, body }),
	removeServiceAccount: (id: string) => http.delete(`/v1/admin/service-accounts/${id}`, none),
	serviceAccountTokens: (id: string) =>
		http.get(`/v1/admin/service-accounts/${id}/tokens`, { schema: z.array(apiTokenSchema) }),
	createServiceAccountToken: (id: string, input: TokenInput) =>
		http.post(`/v1/admin/service-accounts/${id}/tokens`, {
			schema: createdTokenSchema,
			body: input,
		}),
	revokeServiceAccountToken: (id: string, tokenId: string) =>
		http.delete(`/v1/admin/service-accounts/${id}/tokens/${tokenId}`, none),
	providers: () => http.get('/v1/admin/identity-providers', { schema: z.array(providerSchema) }),
	presets: () =>
		http.get('/v1/admin/identity-providers/presets', { schema: z.array(presetSchema) }),
	secrets: () =>
		http.get('/v1/admin/secrets', { schema: z.array(z.object({ name: z.string() })) }),
	saveSecret: (name: string, value: string) =>
		http.put(`/v1/admin/secrets/${encodeURIComponent(name)}`, {
			schema: z.object({ name: z.string() }),
			body: { value },
		}),
	createProvider: (body: ProviderInput) =>
		http.post('/v1/admin/identity-providers', { schema: providerSchema, body }),
	updateProvider: (id: string, body: Partial<ProviderInput>) =>
		http.patch(`/v1/admin/identity-providers/${id}`, { schema: providerSchema, body }),
	removeProvider: (id: string) => http.delete(`/v1/admin/identity-providers/${id}`, none),
	testProvider: (id: string) =>
		http.post(`/v1/admin/identity-providers/${id}/test`, {
			schema: providerTestSchema,
			body: {},
		}),
	clients: () => http.get('/v1/admin/clients', { schema: z.array(clientSchema) }),
	createClient: (body: ClientInput) =>
		http.post('/v1/admin/clients', { schema: clientSchema, body }),
	updateClient: (id: string, body: Partial<ClientInput>) =>
		http.patch(`/v1/admin/clients/${id}`, { schema: clientSchema, body }),
	removeClient: (id: string) => http.delete(`/v1/admin/clients/${id}`, none),
	invitations: () => http.get('/v1/admin/invitations', { schema: z.array(invitationSchema) }),
	createInvitation: (body: InvitationInput) =>
		http.post('/v1/admin/invitations', {
			schema: z.object({ code: z.string(), link: z.string(), invitation: invitationSchema }),
			body,
		}),
	revokeInvitation: (id: string) => http.delete(`/v1/admin/invitations/${id}`, none),
	settings: () => http.get('/v1/admin/auth-settings', { schema: settingsSchema }),
	updateSettings: (body: Partial<AuthSettings>) =>
		http.put('/v1/admin/auth-settings', { schema: settingsSchema, body }),
	audit: (filter: AuditFilter = {}) =>
		http.get('/v1/admin/audit', { schema: z.array(auditEventSchema), query: { ...filter } }),
}
