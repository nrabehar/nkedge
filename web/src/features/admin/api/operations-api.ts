import { z } from 'zod'

import { http } from '$api/http-client'

const moment = z.string().nullable()

const serviceSchema = z.object({
	name: z.string(),
	state: z.enum(['running', 'silent', 'absent']),
	startedAt: moment,
	seenAt: moment,
	memoryBytes: z.number().nullable(),
})
export type ServiceView = z.infer<typeof serviceSchema>

const backupSchema = z.object({
	id: z.number(),
	state: z.string(),
	origin: z.string(),
	bytes: z.number().nullable(),
	withMarketHistory: z.boolean(),
	problem: z.string().nullable(),
	requestedAt: z.string(),
	startedAt: moment,
	finishedAt: moment,
	available: z.boolean(),
})
export type BackupView = z.infer<typeof backupSchema>

const settingsSchema = z.object({
	backupsEnabled: z.boolean(),
	backupEveryHours: z.number(),
	backupsKept: z.number(),
	backupMarketHistory: z.boolean(),
	diskWarningPercent: z.number(),
	silentAfterSeconds: z.number(),
})
export type OperationsSettings = z.infer<typeof settingsSchema>

const problemSchema = z.object({ code: z.string(), subject: z.string().nullable() })
export type OperationsProblem = z.infer<typeof problemSchema>

const overviewSchema = z.object({
	services: z.array(serviceSchema),
	storage: z.object({
		diskBytes: z.number(),
		diskFreeBytes: z.number(),
		databaseBytes: z.number(),
		memoryStoreBytes: z.number().nullable(),
	}),
	backups: z.array(backupSchema),
	nextBackupAt: moment,
	problems: z.array(problemSchema),
	settings: settingsSchema,
})
export type OperationsView = z.infer<typeof overviewSchema>

export const operationsApi = {
	overview: () => http.get('v1/operations', { schema: overviewSchema }),
	backUp: () => http.post('v1/operations/backups', { schema: z.unknown() }),
	saveSettings: (body: OperationsSettings) =>
		http.patch('v1/operations/settings', { schema: settingsSchema, body }),
}
