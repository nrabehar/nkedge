import { z } from 'zod'

import { HttpError, http } from '$api/http-client'

const summarySchema = z.object({
	key: z.string(),
	revision: z.number(),
	bytes: z.number(),
	device: z.string().nullable(),
	updatedAt: z.string(),
})
export type DocumentSummary = z.infer<typeof summarySchema>

const documentSchema = summarySchema.extend({ value: z.unknown() })
export type RemoteDocument = z.infer<typeof documentSchema>

const overviewSchema = z.object({
	documents: z.array(summarySchema),
	sync: z.object({ saveDelaySeconds: z.number(), refreshSeconds: z.number() }),
})
export type WorkspaceOverview = z.infer<typeof overviewSchema>

const savedSchema = z.object({ outcome: z.literal('saved'), document: summarySchema })
const conflictSchema = z.object({
	outcome: z.literal('conflict'),
	document: documentSchema.nullable(),
})
export type SaveOutcome = z.infer<typeof savedSchema> | z.infer<typeof conflictSchema>

const versionSchema = z.object({
	revision: z.number(),
	bytes: z.number(),
	device: z.string().nullable(),
	savedAt: z.string(),
})
export type DocumentVersion = z.infer<typeof versionSchema>

const settingsSchema = z.object({
	maxDocumentKilobytes: z.number(),
	maxAccountMegabytes: z.number(),
	maxDocuments: z.number(),
	keptVersions: z.number(),
	versionEveryMinutes: z.number(),
	saveDelaySeconds: z.number(),
	refreshSeconds: z.number(),
})
export type WorkspaceSettings = z.infer<typeof settingsSchema>

const pathOf = (key: string) => `v1/workspace/documents/${encodeURIComponent(key)}`

const CONFLICT = 409
const KEEPALIVE_LIMIT = 20_000

export type SaveRequest = {
	account: string
	key: string
	baseRevision: number
	value: unknown
	device: string | null
}

export const workspaceApi = {
	overview: (account: string) =>
		http.get('v1/workspace', { schema: overviewSchema, query: { account } }),
	document: (account: string, key: string) =>
		http.get(pathOf(key), { schema: documentSchema, query: { account } }),
	save: async ({ account, key, ...body }: SaveRequest): Promise<SaveOutcome> => {
		try {
			return await http.put(pathOf(key), {
				schema: savedSchema,
				query: { account },
				body,
				keepalive:
					globalThis.document?.visibilityState === 'hidden' &&
					JSON.stringify(body).length < KEEPALIVE_LIMIT,
			})
		} catch (error) {
			if (!(error instanceof HttpError) || error.status !== CONFLICT) throw error
			const conflict = conflictSchema.safeParse(error.body)
			if (!conflict.success) throw error
			return conflict.data
		}
	},
	versions: (key: string) =>
		http.get(`${pathOf(key)}/versions`, { schema: z.array(versionSchema) }),
	restore: (key: string, revision: number, device: string | null) =>
		http.post(`${pathOf(key)}/versions/${revision}/restore`, {
			schema: documentSchema,
			body: { device },
		}),
	settings: () => http.get('v1/workspace/settings', { schema: settingsSchema }),
	updateSettings: (patch: Partial<WorkspaceSettings>) =>
		http.patch('v1/workspace/settings', { schema: settingsSchema, body: patch }),
}

export type WorkspaceTransport = Pick<typeof workspaceApi, 'overview' | 'document' | 'save'>
