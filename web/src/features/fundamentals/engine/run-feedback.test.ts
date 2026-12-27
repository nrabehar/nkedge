import { describe, expect, it } from 'vitest'

import type { MacroSource } from '../api/fundamentals-api'
import { isBusy, requestOf, runOutcome } from './run-feedback'

const source = (
	patch: Partial<MacroSource> = {},
	health: Partial<NonNullable<MacroSource['health']>> = {},
): MacroSource => ({
	id: 's',
	name: 'Source',
	connector: 'rss',
	kind: 'documents',
	config: {},
	enabled: true,
	pollSeconds: null,
	seriesCount: 0,
	status: 'healthy',
	stored: { events: 10, observations: 0, documents: 4 },
	createdAt: '',
	updatedAt: '',
	health: {
		lastAttemptAt: '2026-12-27T10:00:00Z',
		lastSuccessAt: '2026-12-27T10:00:00Z',
		failures: 0,
		lastError: null,
		nextRunAt: '2026-12-27T10:05:00Z',
		backfilledFrom: null,
		startedAt: null,
		...health,
	},
	...patch,
})

describe('run feedback', () => {
	it('waits while the run is queued or still running', () => {
		const request = requestOf(source())
		expect(runOutcome(source({ status: 'queued' }), request)).toEqual({ phase: 'waiting' })
		expect(
			runOutcome(
				source({ status: 'running' }, { lastAttemptAt: '2026-12-27T10:01:00Z' }),
				request,
			),
		).toEqual({ phase: 'waiting' })
	})

	it('reports what a finished run added', () => {
		const request = requestOf(source())
		const after = source(
			{ stored: { events: 13, observations: 0, documents: 4 } },
			{ lastAttemptAt: '2026-12-27T10:01:00Z' },
		)
		expect(runOutcome(after, request)).toEqual({
			phase: 'done',
			ok: true,
			added: { events: 3, observations: 0, documents: 0 },
			error: null,
		})
	})

	it('reports the error of a failed run', () => {
		const request = requestOf(source())
		const failed = source(
			{},
			{ lastAttemptAt: '2026-12-27T10:01:00Z', failures: 1, lastError: 'HTTP 503' },
		)
		expect(runOutcome(failed, request)).toMatchObject({
			phase: 'done',
			ok: false,
			error: 'HTTP 503',
		})
	})

	it('treats queued and running sources as busy', () => {
		expect(isBusy(source({ status: 'queued' }))).toBe(true)
		expect(isBusy(source({ status: 'failing' }))).toBe(false)
	})
})
