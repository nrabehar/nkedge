import { describe, expect, it } from 'vitest'

import type { OperationsView } from '../api/operations-api'
import { describeProblem, isBackingUp, lastGood } from './operations'

const now = Date.parse('2026-12-27T12:00:00Z')

const backup = (state: string, finishedAt: string | null) => ({
	id: 1,
	state,
	origin: 'schedule',
	bytes: 1,
	withMarketHistory: true,
	problem: null,
	requestedAt: '2026-12-25T12:00:00Z',
	startedAt: null,
	finishedAt,
	available: true,
})

const view: OperationsView = {
	services: [],
	storage: { diskBytes: 100e9, diskFreeBytes: 9e9, databaseBytes: 1, memoryStoreBytes: null },
	backups: [backup('running', null), backup('done', '2026-12-25T12:00:00Z')],
	nextBackupAt: null,
	problems: [],
	settings: {
		backupsEnabled: true,
		backupEveryHours: 24,
		backupsKept: 7,
		backupMarketHistory: true,
		diskWarningPercent: 85,
		silentAfterSeconds: 90,
	},
}

const titles = (code: string, subject: string | null = null) =>
	describeProblem({ code, subject }, view, now)

describe('operations', () => {
	it('explains each problem with its cause', () => {
		expect(titles('service_silent', 'collector')?.title).toBe('Price collector has stopped')
		expect(titles('disk_low')?.hint).toContain('9 GB')
		expect(titles('backup_failed', 'disk_full')?.hint).toBe(
			'There was not enough free space. It is tried again every hour.',
		)
		expect(titles('backup_late')?.title).toBe('No backup for 2 days')
		expect(titles('something_new')).toBeUndefined()
	})

	it('reads the state of the backups', () => {
		expect(isBackingUp(view.backups)).toBe(true)
		expect(lastGood(view.backups)?.state).toBe('done')
	})
})
