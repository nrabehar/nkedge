import type {
	PublicKeyCredentialCreationOptionsJSON,
	RegistrationResponseJSON,
} from '@simplewebauthn/browser'
import { z } from 'zod'

import { buildUrl, http } from '$api/http-client'

import {
	apiTokenSchema,
	auditEventSchema,
	createdTokenSchema,
	relationshipSchema,
	type TokenInput,
} from './schemas'

const profileSchema = z.object({
	id: z.string(),
	displayName: z.string(),
	email: z.string().nullable(),
	emailVerified: z.boolean(),
	avatarUrl: z.string().nullable(),
	createdAt: z.coerce.date(),
	lastSignInAt: z.coerce.date().nullable(),
	counts: z.object({ identities: z.number(), passkeys: z.number(), devices: z.number() }),
})
export type Profile = z.infer<typeof profileSchema>

const identitySchema = z.object({
	id: z.string(),
	provider: z.object({ slug: z.string(), name: z.string(), icon: z.string().nullable() }),
	email: z.string().nullable(),
	emailVerified: z.boolean(),
	displayName: z.string().nullable(),
	createdAt: z.coerce.date(),
	lastUsedAt: z.coerce.date().nullable(),
})

const passkeySchema = z.object({
	id: z.string(),
	name: z.string(),
	deviceType: z.string(),
	backedUp: z.boolean(),
	transports: z.array(z.string()),
	createdAt: z.coerce.date(),
	lastUsedAt: z.coerce.date().nullable(),
})

const deviceSchema = z.object({
	id: z.string(),
	name: z.string(),
	algorithm: z.string(),
	createdAt: z.coerce.date(),
	lastUsedAt: z.coerce.date().nullable(),
})

const sessionSchema = z.object({
	id: z.string(),
	kind: z.enum(['browser', 'native']),
	current: z.boolean(),
	client: z.string().nullable(),
	device: z.string().nullable(),
	ip: z.string().nullable(),
	userAgent: z.string().nullable(),
	authMethods: z.array(z.string()),
	createdAt: z.coerce.date(),
	lastSeenAt: z.coerce.date(),
	expiresAt: z.coerce.date(),
})

const creationOptionsSchema = z.object({
	flowId: z.string(),
	options: z.custom<PublicKeyCredentialCreationOptionsJSON>(
		(value) => typeof value === 'object' && value !== null && 'challenge' in value,
	),
})

const none = { schema: z.unknown() }

export const accountApi = {
	profile: () => http.get('/v1/account', { schema: profileSchema }),
	rename: (displayName: string) =>
		http.patch('/v1/account', { schema: profileSchema, body: { displayName } }),
	identities: () => http.get('/v1/account/identities', { schema: z.array(identitySchema) }),
	unlink: (id: string) => http.delete(`/v1/account/identities/${id}`, none),
	passkeys: () => http.get('/v1/account/passkeys', { schema: z.array(passkeySchema) }),
	passkeyOptions: () =>
		http.post('/v1/account/passkeys/options', { schema: creationOptionsSchema, body: {} }),
	addPasskey: (flowId: string, credential: RegistrationResponseJSON, name: string) =>
		http.post('/v1/account/passkeys', {
			schema: z.object({ passkey: passkeySchema }),
			body: { flowId, credential, name },
		}),
	renamePasskey: (id: string, name: string) =>
		http.patch(`/v1/account/passkeys/${id}`, { ...none, body: { name } }),
	removePasskey: (id: string) => http.delete(`/v1/account/passkeys/${id}`, none),
	devices: () => http.get('/v1/account/devices', { schema: z.array(deviceSchema) }),
	renameDevice: (id: string, name: string) =>
		http.patch(`/v1/account/devices/${id}`, { ...none, body: { name } }),
	removeDevice: (id: string) => http.delete(`/v1/account/devices/${id}`, none),
	sessions: () => http.get('/v1/account/sessions', { schema: z.array(sessionSchema) }),
	endSession: (id: string) => http.delete(`/v1/account/sessions/${id}`, none),
	endOtherSessions: () =>
		http.post('/v1/account/sessions/revoke-others', {
			schema: z.object({ revoked: z.number() }),
			body: {},
		}),
	tokens: () => http.get('/v1/account/tokens', { schema: z.array(apiTokenSchema) }),
	createToken: (input: TokenInput) =>
		http.post('/v1/account/tokens', { schema: createdTokenSchema, body: input }),
	revokeToken: (id: string) => http.delete(`/v1/account/tokens/${id}`, none),
	access: () =>
		http.get('/v1/account/access', {
			schema: z.object({
				relationships: z.array(relationshipSchema),
				permissions: z.array(z.string()),
			}),
		}),
	activity: () => http.get('/v1/account/activity', { schema: z.array(auditEventSchema) }),
	exportUrl: () => buildUrl('/v1/account/export'),
	remove: () => http.delete('/v1/account', none),
}
