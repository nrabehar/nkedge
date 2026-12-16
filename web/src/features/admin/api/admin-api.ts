import { z } from 'zod'

import { http } from '$api/http-client'

import { getAdminToken } from '../state/admin-token'

const sourceSchema = z.object({
	id: z.uuid(),
	name: z.string(),
	provider: z.string(),
	environment: z.string(),
	config: z.record(z.string(), z.string()),
	enabled: z.boolean(),
	instruments: z.number(),
	updatedAt: z.coerce.date(),
})
export type AdminSource = z.infer<typeof sourceSchema>

const secretSchema = z.object({
	name: z.string(),
	hint: z.string(),
	updatedAt: z.coerce.date(),
})

const connectionSchema = z.object({ ok: z.boolean(), message: z.string().optional() })

const remoteSchema = z.object({
	symbol: z.string(),
	name: z.string(),
	type: z.string(),
	tradeable: z.boolean(),
	registered: z.boolean(),
})

const registerSchema = z.object({
	registered: z.array(z.string()),
	missing: z.array(z.string()),
})

const TARGET_STATES = ['disabled', 'pending', 'backfilling', 'lagging', 'ok'] as const

const targetSchema = z.object({
	id: z.uuid(),
	instrumentId: z.uuid(),
	symbol: z.string(),
	source: z.string(),
	resolution: z.string(),
	since: z.coerce.date(),
	enabled: z.boolean(),
	state: z.enum(TARGET_STATES),
	coveredFrom: z.coerce.date().nullish(),
	coveredTo: z.coerce.date().nullish(),
	lagSeconds: z.number().nullish(),
})
export type AdminTarget = z.infer<typeof targetSchema>

const instrumentSchema = z.object({
	id: z.uuid(),
	symbol: z.string(),
	name: z.string(),
	type: z.string(),
	source: z.string(),
	tradeable: z.boolean(),
})

const empty = z.undefined()

const auth = () => ({ Authorization: `Bearer ${getAdminToken()}` })

const options = <T extends z.ZodType>(schema: T) => ({
	schema,
	headers: auth(),
	retryOnUnauthorized: false,
})

export interface NewSource {
	name: string
	provider: string
	environment: string
	config: Record<string, string>
}

export interface NewTargets {
	instrumentIds: string[]
	resolutions: string[]
	since: Date
}

export const adminApi = {
	sources: () => http.get('/v1/admin/sources', options(z.array(sourceSchema))),
	createSource: (body: NewSource) =>
		http.post('/v1/admin/sources', { ...options(sourceSchema), body }),
	updateSource: (id: string, body: { enabled?: boolean }) =>
		http.patch(`/v1/admin/sources/${id}`, { ...options(sourceSchema), body }),
	deleteSource: (id: string) => http.delete(`/v1/admin/sources/${id}`, options(empty)),
	testSource: (id: string) =>
		http.post(`/v1/admin/sources/${id}/test`, { ...options(connectionSchema), body: {} }),
	remoteInstruments: (id: string, q: string) =>
		http.get(`/v1/admin/sources/${id}/remote-instruments`, {
			...options(z.array(remoteSchema)),
			query: { q: q === '' ? undefined : q },
		}),
	registerInstruments: (id: string, symbols: string[]) =>
		http.post(`/v1/admin/sources/${id}/instruments`, {
			...options(registerSchema),
			body: { symbols },
		}),
	instruments: () => http.get('/v1/admin/instruments', options(z.array(instrumentSchema))),
	secrets: () => http.get('/v1/admin/secrets', options(z.array(secretSchema))),
	saveSecret: (name: string, value: string) =>
		http.put(`/v1/admin/secrets/${encodeURIComponent(name)}`, {
			...options(secretSchema),
			body: { value },
		}),
	deleteSecret: (name: string) =>
		http.delete(`/v1/admin/secrets/${encodeURIComponent(name)}`, options(empty)),
	targets: () => http.get('/v1/admin/targets', options(z.array(targetSchema))),
	createTargets: (body: NewTargets) =>
		http.post('/v1/admin/targets', { ...options(z.object({ created: z.number() })), body }),
	updateTarget: (id: string, body: { enabled: boolean }) =>
		http.patch(`/v1/admin/targets/${id}`, { ...options(empty), body }),
	deleteTarget: (id: string) => http.delete(`/v1/admin/targets/${id}`, options(empty)),
}
